import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DUMMY_DEBATE } from "../data/dummyDebate";
import { api } from "../lib/api";

function createSessionId() {
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function initialGameState() {
  return {
    mode: "boardroom",
    setupPhase: "modeSelect",
    phase: "discussion",
    playerTeam: [],
    maxMembers: 3,
    argumentLimit: 10,
    difficulty: "standard",
    finalVerdict: null,
    topic: "",
    temperature: null,
    sessionId: "",
  };
}

function reconcileTeam(team = [], agents = []) {
  const agentMap = new Map((agents || []).map((agent) => [String(agent.id), agent]));
  return (team || [])
    .map((member) => agentMap.get(String(member?.id || "")))
    .filter(Boolean);
}

function deriveMembersFromMessages(messages = [], agents = []) {
  const participantSnapshot = [...messages]
    .reverse()
    .find((message) => Array.isArray(message?.sessionParticipants) && message.sessionParticipants.length)
    ?.sessionParticipants;
  if (participantSnapshot?.length) {
    return participantSnapshot.map((participant) => ({
      id: String(participant.id),
      name: String(participant.name || ""),
      role: String(participant.role || ""),
      avatarInitials: String(participant.avatarInitials || ""),
    }));
  }

  const agentMap = new Map((agents || []).map((agent) => [String(agent.id), agent]));
  const seen = new Set();
  const members = [];

  (messages || []).forEach((message) => {
    const speakerId = String(message?.speakerId || "");
    if (!speakerId || speakerId === "user" || speakerId === "orchestrator" || seen.has(speakerId)) return;
    const agent = agentMap.get(speakerId);
    if (!agent) return;
    seen.add(speakerId);
    members.push(agent);
  });

  return members;
}

const useAppStore = create(
  persist(
    (set, get) => ({
      token: "",
      user: null,
      apiRoutingMode: "openrouter_only",
      ollamaModel: "llama3.1:latest",
      orchestratorMode: "fast",
      memoryMode: "minimal",
      toolCallingEnabled: true,
      // Single AI mode uses only the defaultApi; Multi AI mode uses per-persona routing
      // with a fallback.
      aiMode: "single",
      defaultApi: "localapi",
      fallbackApi: "openrouter",
      localApiProvider: "chatgpt", // sub-provider used when defaultApi === "localapi"
      agents: [],
      messages: [],
      discussionHistory: [],
      isLoadingHistory: false,
      isLoadingReply: false,
      followupQuestion: "",
      suggestion: "",
      theme: "light",
      gameState: initialGameState(),
      // Boardroom Whiteboard: the shared "single source of truth" board for
      // Idea Validation sessions. See backend/features/whiteboard.
      whiteboard: { problems: [], openQuestions: [] },
      suggestVerdict: false,
      isLoadingWhiteboard: false,
      // Left sidebar collapse state (manual toggle; App also auto-collapses on narrow screens).
      sidebarCollapsed: false,
      // Pending "comment" pin: set when the founder clicks Comment on a Whiteboard
      // card, cleared once the message is sent.
      pendingPin: null,
      // Replay state
      isReplaying: false,
      replaySpeed: 1,
      replayCurrentIndex: 0,
      replayMessages: [],
      replayWhiteboardProblems: [],
      replayIntervalId: null,

      bootstrapSession: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const [{ user }, { agents }] = await Promise.all([api.me(token), api.listAgents(token)]);
          const nextAgents = Array.isArray(agents) ? agents : [];
          set((state) => {
            const isBoardroomSession = state.gameState.mode === "boardroom";
            const gameState = isBoardroomSession ? state.gameState : initialGameState();
            return {
              user,
              agents: nextAgents,
              gameState: {
                ...gameState,
                mode: "boardroom",
                playerTeam: reconcileTeam(gameState.playerTeam, nextAgents),
              },
              ...(isBoardroomSession ? {} : { messages: [] }),
            };
          });
	        } catch {
	          get().signOut();
	        }
      },

      reloadAgents: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const { agents } = await api.listAgents(token);
          const nextAgents = Array.isArray(agents) ? agents : [];
          set((state) => ({
            agents: nextAgents,
            gameState: {
              ...state.gameState,
              playerTeam: reconcileTeam(state.gameState.playerTeam, nextAgents),
            },
          }));
	        } catch (error) {
	          console.error("Agent reload failed:", error);
	          set({ agents: [] });
	        }
      },

      createAgent: async (payload) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        const { agent } = await api.createAgent(payload, token);
        await get().reloadAgents();
        return agent;
      },

      updateAgent: async (agentId, payload) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        const { agent } = await api.updateAgent(agentId, payload, token);
        set((state) => {
          const nextAgents = state.agents.map((a) => (a.id === agent.id ? agent : a));
          const patchTeam = (team) => team.map((a) => (a.id === agent.id ? agent : a));
          return {
            agents: nextAgents,
            gameState: {
              ...state.gameState,
              playerTeam: patchTeam(state.gameState.playerTeam),
            },
          };
        });
        return agent;
      },

      deleteAgent: async (agentId) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        await api.deleteAgent(agentId, token);
        set((state) => {
          const nextAgents = state.agents.filter((a) => a.id !== agentId);
          return {
            agents: nextAgents,
            gameState: {
              ...state.gameState,
              playerTeam: state.gameState.playerTeam.filter((a) => a.id !== agentId),
            },
          };
        });
      },

      suggestAgents: async ({ topic, maxSuggestions, mode } = {}) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        return api.suggestAgents(
          { topic, maxSuggestions, mode, ollamaModel: get().ollamaModel },
          token
        );
      },

      findAgentDraft: async ({ name, topic } = {}) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        return api.findAgentDraft({ name, topic, ollamaModel: get().ollamaModel }, token);
      },

      generateBoardroomVerdict: async ({ sessionId, topic, messages }) => {
        const token = get().token;
        if (!token) throw new Error("Not authenticated.");
        const { aiMode, defaultApi, apiRoutingMode, localApiProvider, ollamaModel } = get();
        const { verdict } = await api.generateBoardroomVerdict(
          {
            sessionId,
            topic,
            messages,
            apiRoutingMode: aiMode === "single" ? defaultApi : apiRoutingMode,
            localApiProvider,
            ollamaModel,
          },
          token
        );
        set((state) => ({
          gameState: {
            ...state.gameState,
            finalVerdict: verdict || null,
          },
        }));
        return verdict;
      },

      authenticate: async (mode, payload) => {
        const response = mode === "register" ? await api.register(payload) : await api.login(payload);
        set({ token: response.token, user: response.user });
      },

      signOut: () =>
        set({
          token: "",
          user: null,
          apiRoutingMode: "openrouter_only",
          ollamaModel: "llama3.1:latest",
          orchestratorMode: "fast",
          memoryMode: "minimal",
          toolCallingEnabled: true,
          aiMode: "single",
          defaultApi: "localapi",
          fallbackApi: "openrouter",
          localApiProvider: "chatgpt",
          gameState: initialGameState(),
          messages: [],
          discussionHistory: [],
          followupQuestion: "",
          suggestion: "",
          whiteboard: { problems: [], openQuestions: [] },
          suggestVerdict: false,
          pendingPin: null,
        }),

      loadMessages: async () => {
        const token = get().token;
        const { topic, sessionId } = get().gameState;
        if (!token || !topic || !sessionId) {
          set({ messages: [] });
          return;
        }
        try {
          const { messages, reports } = await api.listMessages(token, { topic, sessionId });
          const savedReport = Array.isArray(reports) ? reports[0]?.verdict || null : null;
          set((state) => ({
            messages: messages || [],
            gameState: {
              ...state.gameState,
              finalVerdict: savedReport,
            },
          }));
          if (get().gameState.mode === "boardroom") {
            get().loadWhiteboard();
          }
	        } catch {
	          set((state) => ({
              messages: [],
              gameState: {
                ...state.gameState,
                finalVerdict: null,
              },
            }));
	        }
      },

      loadWhiteboard: async () => {
        const token = get().token;
        const { topic, sessionId, mode } = get().gameState;
        if (!token || !sessionId || mode !== "boardroom") {
          set({ whiteboard: { problems: [], openQuestions: [] }, suggestVerdict: false });
          return;
        }
        set({ isLoadingWhiteboard: true });
        try {
          const { whiteboard } = await api.getWhiteboard({ sessionId, topic }, token);
          set({
            whiteboard: whiteboard || { problems: [], openQuestions: [] },
            suggestVerdict: Boolean(
              whiteboard?.problems?.length && whiteboard.problems.every((p) => p.status === "resolved")
            ),
          });
	        } catch {
	          set({ whiteboard: { problems: [], openQuestions: [] } });
	        } finally {
          set({ isLoadingWhiteboard: false });
        }
      },

      // Founder direct edit on the whiteboard (resolve/delete/reopen), bypassing the debate.
      applyFounderWhiteboardOp: async (op) => {
        const token = get().token;
        const { topic, sessionId } = get().gameState;
        if (!token || !sessionId || !op?.type) return;
        try {
          const { whiteboard } = await api.applyWhiteboardOp({ sessionId, topic, op }, token);
          set({
            whiteboard: whiteboard || { problems: [], openQuestions: [] },
            suggestVerdict: Boolean(
              whiteboard?.problems?.length && whiteboard.problems.every((p) => p.status === "resolved")
            ),
          });
	        } catch {
	          void 0;
	        }
      },

      // Whiteboard "Comment" hover action: stage a pin so the next sent message
      // references that problem/question card.
      setPendingPin: (pin) => set({ pendingPin: pin }),
      clearPendingPin: () => set({ pendingPin: null }),

      toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (value) => set({ sidebarCollapsed: Boolean(value) }),

      loadDiscussionHistory: async () => {
        const token = get().token;
        if (!token) {
          set({ discussionHistory: [] });
          return;
        }

        set({ isLoadingHistory: true });
        try {
          const { messages, reports } = await api.listMessages(token);
          const grouped = new Map();
          const reportMap = new Map(
            (Array.isArray(reports) ? reports : []).map((report) => [`${report.sessionId}::${report.topic}`, report])
          );

          (messages || []).forEach((msg) => {
            const sessionId = String(msg.sessionId || "");
            const topic = String(msg.topic || "");
            if (!sessionId || !topic) return;

            const key = `${sessionId}::${topic}`;
            const existing = grouped.get(key) || {
              sessionId,
              topic,
              messages: [],
              lastTimestamp: 0,
              totalMessages: 0,
            };

            existing.messages.push(msg);
            existing.totalMessages += 1;
            existing.lastTimestamp = Math.max(existing.lastTimestamp, Number(msg.timestamp || 0));
            grouped.set(key, existing);
          });

          const discussionHistory = Array.from(grouped.values())
            .map((entry) => ({
              ...entry,
              messages: entry.messages.sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0)),
              report: reportMap.get(`${entry.sessionId}::${entry.topic}`)?.verdict || null,
              // Reports are only saved after a verdict. Older/in-progress Idea
              // Validation sessions therefore have no report to identify their
              // Reopen in the Boardroom dashboard with its whiteboard.
              mode: "boardroom",
            }))
            .sort((a, b) => b.lastTimestamp - a.lastTimestamp);

          // Add dummy debate as a demo entry at the top
          const dummyEntry = {
            sessionId: "demo-replay-session",
            topic: "🎬 DEMO: AI-powered restaurant where robots cook all meals with personalized menus",
            messages: [],
            lastTimestamp: Date.now(), // Current time to appear at top
            totalMessages: 26,
            report: null,
            mode: "boardroom",
            isDemo: true, // Flag to identify this as the demo
          };

          set({ discussionHistory: [dummyEntry, ...discussionHistory] });
	        } catch {
	          set({ discussionHistory: [] });
	        } finally {
          set({ isLoadingHistory: false });
        }
      },

      openHistoryDiscussion: (entry) => {
        // Handle demo replay entry specially
        if (entry.isDemo) {
          // Load the dummy debate data directly
          set((state) => ({
            gameState: {
              ...state.gameState,
              mode: "boardroom",
              setupPhase: "ready",
              phase: "draft",
              topic: DUMMY_DEBATE.topic,
              sessionId: DUMMY_DEBATE.sessionId,
              playerTeam: DUMMY_DEBATE.agents,
              finalVerdict: DUMMY_DEBATE.verdict || null,
            },
            messages: DUMMY_DEBATE.messages,
            followupQuestion: "",
            suggestion: "",
            whiteboard: {
              problems: DUMMY_DEBATE.whiteboardProblems,
              openQuestions: [],
            },
          }));
          return;
        }
        
        set((state) => ({
          gameState: {
            ...state.gameState,
            mode: "boardroom",
            setupPhase: "ready",
            phase: "draft",
            topic: entry.topic,
            sessionId: entry.sessionId,
            playerTeam: deriveMembersFromMessages(entry.messages || [], state.agents),
            finalVerdict: entry.report || null,
          },
          messages: entry.messages || [],
          followupQuestion: "",
          suggestion: "",
        }));
        
        // Load whiteboard if this is a boardroom discussion
        get().loadWhiteboard();
      },

      sendBoardroomMessage: async (text, refersTo = null) => {
        const token = get().token;
        const { gameState, messages } = get();
        if (!token || !text.trim() || !gameState.topic || !gameState.sessionId) return;
        const sessionParticipants = gameState.playerTeam.map((member) => ({
          id: member.id,
          name: member.name,
          role: member.role,
          avatarInitials: member.avatarInitials,
        }));
        const sessionParticipantIds = sessionParticipants.map((member) => member.id);

        const userMessage = {
          sessionId: gameState.sessionId,
          topic: gameState.topic,
          sessionParticipantIds,
          sessionParticipants,
          speakerId: "user",
          speakerName: "You",
          speakerInitials: "ME",
          isUser: true,
          text: text.trim(),
          timestamp: Date.now(),
          refersTo: refersTo || null,
        };

        const optimisticMessageId = `local-orchestrator-${Date.now()}`;
        const mergedMessages = [...messages, { ...userMessage, id: `local-${Date.now()}` }];
        const optimisticOrchestratorMessage = {
          id: optimisticMessageId,
          speakerId: "orchestrator",
          speakerName: "Orchestrator",
          speakerInitials: "OR",
          isUser: false,
          text: "Selecting next speaker...",
          timestamp: Date.now(),
        };
        set({
          messages: [...mergedMessages, optimisticOrchestratorMessage],
          followupQuestion: "",
          suggestion: "",
        });

	        try {
	          await api.createMessage(userMessage, token);
	        } catch {
	          void 0;
	        }

        set({ isLoadingReply: true });
        try {
          const { aiMode, defaultApi, apiRoutingMode } = get();
          const effectiveRoutingMode = aiMode === "single" ? defaultApi : apiRoutingMode;

          const result = await api.runOrchestrator(
            {
              taskGoal: gameState.topic || "Advance the discussion with clear, role-grounded reasoning.",
              selectedAgentIds: gameState.playerTeam.map((m) => m.id),
              priorMessages: mergedMessages,
              maxIterations: 1,
              allowMetaMemory: true,
              metaMemory: { summary: "" },
              apiRoutingMode: effectiveRoutingMode,
              localApiProvider: get().localApiProvider,
              ollamaModel: get().ollamaModel,
              orchestratorMode: get().orchestratorMode,
              memoryMode: get().memoryMode,
              topic: gameState.topic,
              sessionId: gameState.sessionId,
              discussionMode: "boardroom",
              toolCallingEnabled: get().toolCallingEnabled,
            },
            token
          );

          if (!Array.isArray(result.messages)) {
            throw new Error("The orchestrator returned an invalid discussion transcript.");
          }
          const resolvedMessages = result.messages.map((message) => ({
            ...message,
            topic: gameState.topic,
            sessionId: gameState.sessionId,
          }));

          set({
            messages: resolvedMessages,
            followupQuestion: result.clarifyingQuestion || "",
            suggestion: result.suggestion || "",
            whiteboard: result.whiteboard || get().whiteboard,
            suggestVerdict: Boolean(result.suggestVerdict),
          });
          get().clearPendingPin();

          const newAgentMessages = resolvedMessages.filter(
            (m) => !m.isUser && Number(m.timestamp || 0) >= userMessage.timestamp
          );
          await Promise.all(
            newAgentMessages.map((m) =>
              api.createMessage(
                {
                  id: m.id,
                  sessionId: gameState.sessionId,
                  topic: gameState.topic,
                  sessionParticipantIds,
                  sessionParticipants,
                  speakerId: m.speakerId,
                  speakerName: m.speakerName,
                  speakerInitials: m.speakerInitials,
                  isUser: false,
                  text: m.text,
                  toolCalls: Array.isArray(m.toolCalls) ? m.toolCalls : [],
                  timestamp: m.timestamp || Date.now(),
                },
                token
              ).catch(() => null)
            )
          );
	        } catch (error) {
            console.error("Boardroom message orchestration failed:", error);
	          set((state) => ({
	            messages: state.messages.filter((m) => m.id !== optimisticMessageId),
	            followupQuestion: error.message || "Temporary orchestration issue. Please send again.",
          }));
        } finally {
          set({ isLoadingReply: false });
        }
      },

      setMode: () =>
        set(() => ({
          gameState: {
            ...initialGameState(),
            mode: "boardroom",
            setupPhase: "topicSelect",
          },
          messages: [],
          followupQuestion: "",
          suggestion: "",
        })),

      setTopic: (topic, temperature) =>
        set((state) => ({
          gameState: {
            ...state.gameState,
            topic,
            temperature,
            sessionId: createSessionId(),
            setupPhase: "memberSelect",
          },
          messages: [],
          followupQuestion: "",
          suggestion: "",
        })),

      goToSetupPhase: (setupPhase) =>
        set((state) => ({ gameState: { ...state.gameState, setupPhase } })),

      setArgumentLimit: (value) =>
        set((state) => {
          const parsed = value === "infinite" ? "infinite" : Number(value);
          const totalRounds = parsed === "infinite" ? null : Math.max(1, Math.min(50, parsed || 10));
          return {
            gameState: {
              ...state.gameState,
              argumentLimit: parsed === "infinite" ? "infinite" : totalRounds,
              totalRounds,
            },
          };
        }),

      setDifficulty: (difficulty) =>
        set((state) => ({
          gameState: { ...state.gameState, difficulty: difficulty || "standard" },
        })),

      setMaxMembers: (value) =>
        set((state) => {
          const nextValue = Math.max(1, Math.min(8, Number(value) || 3));
          const nextTeam = state.gameState.playerTeam.slice(0, nextValue);
          return {
            gameState: {
              ...state.gameState,
              maxMembers: nextValue,
              playerTeam: nextTeam,
            },
          };
        }),

      toggleMember: (agentId) => {
        const { gameState, agents } = get();
        const exists = gameState.playerTeam.find((a) => a.id === agentId);
        if (exists) {
          set((state) => ({
            gameState: {
              ...state.gameState,
              playerTeam: state.gameState.playerTeam.filter((a) => a.id !== agentId),
            },
          }));
          return;
        }
        if (gameState.playerTeam.length >= gameState.maxMembers) return;
        const agent = agents.find((a) => a.id === agentId);
        if (!agent) return;
        set((state) => ({
          gameState: { ...state.gameState, playerTeam: [...state.gameState.playerTeam, agent] },
        }));
      },

      completeSetup: async () => {
        set((state) => ({
          gameState: { ...state.gameState, setupPhase: "ready", mode: "boardroom" },
        }));
      },

      setApiRoutingMode: (apiRoutingMode) => set({ apiRoutingMode }),
      setOllamaModel: (ollamaModel) => set({ ollamaModel }),
      setOrchestratorMode: (orchestratorMode) => set({ orchestratorMode }),
      setMemoryMode: (memoryMode) => set({ memoryMode }),
      setToolCallingEnabled: (toolCallingEnabled) => set({ toolCallingEnabled: Boolean(toolCallingEnabled) }),
      setAiMode: (aiMode) => set({ aiMode }),
      setDefaultApi: (defaultApi) => set({ defaultApi }),
      setFallbackApi: (fallbackApi) => set({ fallbackApi }),
      setLocalApiProvider: (localApiProvider) => set({ localApiProvider }),

      resetSession: () =>
        set({
          gameState: initialGameState(),
          messages: [],
          discussionHistory: [],
          followupQuestion: "",
          suggestion: "",
          whiteboard: { problems: [], openQuestions: [] },
          suggestVerdict: false,
          pendingPin: null,
          isReplaying: false,
          replaySpeed: 1,
          replayCurrentIndex: 0,
          replayMessages: [],
          replayWhiteboardProblems: [],
          replayIntervalId: null,
        }),

      // Replay control actions
      startReplay: (debateData) => {
        const { messages, whiteboardProblems, topic, agents } = debateData;
        
        // Clear any existing interval
        const currentIntervalId = get().replayIntervalId;
        if (currentIntervalId) {
          clearInterval(currentIntervalId);
        }

        // Reset display
        set({
          isReplaying: true,
          replayCurrentIndex: 0,
          replayMessages: messages,
          replayWhiteboardProblems: whiteboardProblems,
          messages: [],
          whiteboard: { problems: [], openQuestions: [] },
          gameState: {
            ...get().gameState,
            topic,
            playerTeam: agents,
          },
        });

        // Start playback
        get().resumeReplay();
      },

      pauseReplay: () => {
        const intervalId = get().replayIntervalId;
        if (intervalId) {
          clearInterval(intervalId);
        }
        set({ replayIntervalId: null });
      },

      resumeReplay: () => {
        // Clear any existing interval
        const currentIntervalId = get().replayIntervalId;
        if (currentIntervalId) {
          clearInterval(currentIntervalId);
        }

        const { replaySpeed } = get();
        const baseDelay = 1000; // 1 second at 1x
        const delay = baseDelay / replaySpeed;

        const intervalId = setInterval(() => {
          const { replayCurrentIndex, replayMessages, replayWhiteboardProblems } = get();

          if (replayCurrentIndex >= replayMessages.length) {
            // Replay complete
            get().stopReplay();
            return;
          }

          const message = replayMessages[replayCurrentIndex];
          
          // Add message to display
          set((state) => ({
            messages: [...state.messages, message],
            replayCurrentIndex: replayCurrentIndex + 1,
          }));

          // Handle whiteboard changes
          if (message.whiteboardAction && message.problemId) {
            const problem = replayWhiteboardProblems.find((p) => p.id === message.problemId);
            if (!problem) return;

            set((state) => {
              let updatedProblems = [...(state.whiteboard.problems || [])];

              if (message.whiteboardAction === "create") {
                // Add new problem
                updatedProblems.push({
                  ...problem,
                  status: "open",
                  solution: null,
                  resolvedBy: null,
                  highlighted: true,
                });
              } else if (message.whiteboardAction === "resolve") {
                // Resolve existing problem
                updatedProblems = updatedProblems.map((p) =>
                  p.id === message.problemId
                    ? { ...p, status: "resolved", solution: message.solution || problem.solution, resolvedBy: problem.resolvedBy, highlighted: true }
                    : p
                );
              } else if (message.whiteboardAction === "update") {
                // Update existing problem
                updatedProblems = updatedProblems.map((p) =>
                  p.id === message.problemId ? { ...problem, highlighted: true } : p
                );
              }

              return {
                whiteboard: {
                  ...state.whiteboard,
                  problems: updatedProblems,
                },
              };
            });

            // Remove highlight after animation
            setTimeout(() => {
              set((state) => ({
                whiteboard: {
                  ...state.whiteboard,
                  problems: (state.whiteboard.problems || []).map((p) =>
                    p.id === message.problemId ? { ...p, highlighted: false } : p
                  ),
                },
              }));
            }, 2000);
          }
        }, delay);

        set({ replayIntervalId: intervalId });
      },

      stopReplay: () => {
        const intervalId = get().replayIntervalId;
        if (intervalId) {
          clearInterval(intervalId);
        }

        // Show final state
        set((state) => ({
          isReplaying: false,
          replayIntervalId: null,
          messages: state.replayMessages,
          whiteboard: {
            ...state.whiteboard,
            problems: state.replayWhiteboardProblems.map((p) => ({ ...p, highlighted: false })),
          },
        }));
      },

      setReplaySpeed: (speed) => {
        const isPlaying = get().replayIntervalId !== null;
        set({ replaySpeed: speed });
        
        if (isPlaying) {
          // Restart interval with new speed
          get().pauseReplay();
          get().resumeReplay();
        }
      },

      toggleReplayPlayPause: () => {
        const isPlaying = get().replayIntervalId !== null;
        if (isPlaying) {
          get().pauseReplay();
        } else {
          get().resumeReplay();
        }
      },

      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === "light" ? "dark" : "light",
        })),
    }),
    {
      name: "ai-council-store",
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        theme: state.theme,
        apiRoutingMode: state.apiRoutingMode,
        ollamaModel: state.ollamaModel,
        orchestratorMode: state.orchestratorMode,
        memoryMode: state.memoryMode,
        toolCallingEnabled: state.toolCallingEnabled,
        aiMode: state.aiMode,
        defaultApi: state.defaultApi,
        fallbackApi: state.fallbackApi,
        localApiProvider: state.localApiProvider,
        gameState: state.gameState,
        discussionHistory: state.discussionHistory,
        messages: state.messages,
      }),
    }
  )
);

export { useAppStore, initialGameState };
