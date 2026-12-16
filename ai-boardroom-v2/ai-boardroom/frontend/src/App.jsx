import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { ControlBar } from "./components/ControlBar";
import { PersonaEditor } from "./components/PersonaEditor";
import { PhaseSelect } from "./components/PhaseSelect";
import { TopicSelect } from "./components/TopicSelect";
import { MemberSelect } from "./components/MemberSelect";
import { BoardroomDashboard } from "./components/BoardroomDashboard";
import { ProfilePage } from "./components/ProfilePage";
import { DiscussionHistory } from "./components/DiscussionHistory";
import { AuthPage } from "./components/AuthPage";
import { Button } from "./components/ui/Button";
import ArgumentsView from "./components/ArgumentsView";
import VerdictReportViewer from "./components/VerdictReportViewer";
import { useAppStore } from "./store/useAppStore";
import { downloadPdf } from "./lib/pdf";

function buildReportPdfSections(verdict, topic) {
  if (!verdict) return [];

  const sections = [
    { type: "title", text: "AI Boardroom Idea Validation Report" },
    { type: "paragraph", text: `Topic: ${topic || "Untitled debate"}` },
  ];

  if (verdict.overallVerdict) {
    sections.push({ type: "heading", text: "Overall Verdict" }, { type: "paragraph", text: verdict.overallVerdict });
  }
  if (verdict.executiveSummary) {
    sections.push({ type: "heading", text: "Executive Summary" }, { type: "paragraph", text: verdict.executiveSummary });
  }
  if (verdict.scores) {
    sections.push(
      { type: "heading", text: "Viability Scores" },
      {
        type: "list",
        items: [
          `Market Opportunity: ${verdict.scores.marketOpportunity ?? "—"}/100`,
          `Financial Viability: ${verdict.scores.financialViability ?? "—"}/100`,
          `Technical Feasibility: ${verdict.scores.technicalFeasibility ?? "—"}/100`,
          `Investment Attractiveness: ${verdict.scores.investmentAttractiveness ?? "—"}/100`,
        ],
      }
    );
  }
  if (verdict.risks) {
    sections.push(
      { type: "heading", text: "Risk Assessment" },
      {
        type: "list",
        items: [
          `Legal Risk: ${verdict.risks.legalRisk ?? "—"}`,
          `Ethical Risk: ${verdict.risks.ethicalRisk ?? "—"}`,
          `Operational Risk: ${verdict.risks.operationalRisk ?? "—"}`,
          `Market Risk: ${verdict.risks.marketRisk ?? "—"}`,
        ],
      }
    );
  }
  if (verdict.keyStrengths?.length) {
    sections.push({ type: "heading", text: "Key Strengths" }, { type: "list", items: verdict.keyStrengths });
  }
  if (verdict.criticalWeaknesses?.length) {
    sections.push({ type: "heading", text: "Critical Weaknesses" }, { type: "list", items: verdict.criticalWeaknesses });
  }
  if (verdict.recommendedNextSteps?.length) {
    sections.push({ type: "heading", text: "Recommended Next Steps" }, { type: "list", items: verdict.recommendedNextSteps });
  }
  if (verdict.councilNotes) {
    sections.push({ type: "heading", text: "Council Notes" }, { type: "paragraph", text: verdict.councilNotes });
  }

  return sections;
}

function App() {
  const token = useAppStore((state) => state.token);
  const agents = useAppStore((state) => state.agents);
  const gameState = useAppStore((state) => state.gameState);
  const messages = useAppStore((state) => state.messages);
  const theme = useAppStore((state) => state.theme);
  const finalVerdict = useAppStore((state) => state.gameState.finalVerdict);
  const authenticate = useAppStore((state) => state.authenticate);
  const signOut = useAppStore((state) => state.signOut);
  const toggleTheme = useAppStore((state) => state.toggleTheme);
  const bootstrapSession = useAppStore((state) => state.bootstrapSession);
  const setMode = useAppStore((state) => state.setMode);
  const setTopic = useAppStore((state) => state.setTopic);
  const goToSetupPhase = useAppStore((state) => state.goToSetupPhase);
  const toggleMember = useAppStore((state) => state.toggleMember);
  const completeSetup = useAppStore((state) => state.completeSetup);
  const resetSession = useAppStore((state) => state.resetSession);
  const loadDiscussionHistory = useAppStore((state) => state.loadDiscussionHistory);
  const openHistoryDiscussion = useAppStore((state) => state.openHistoryDiscussion);
  const discussionHistory = useAppStore((state) => state.discussionHistory);
  const isLoadingHistory = useAppStore((state) => state.isLoadingHistory);
  const reloadAgents = useAppStore((state) => state.reloadAgents);
  const maxMembers = useAppStore((state) => state.gameState.maxMembers);
  const setMaxMembers = useAppStore((state) => state.setMaxMembers);
  const argumentLimit = useAppStore((state) => state.gameState.argumentLimit);
  const setArgumentLimit = useAppStore((state) => state.setArgumentLimit);
  const difficulty = useAppStore((state) => state.gameState.difficulty);
  const setDifficulty = useAppStore((state) => state.setDifficulty);
  const generateBoardroomVerdict = useAppStore((state) => state.generateBoardroomVerdict);
  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed);
  const toggleSidebarCollapsed = useAppStore((state) => state.toggleSidebarCollapsed);
  const setSidebarCollapsed = useAppStore((state) => state.setSidebarCollapsed);

  const [activeTab, setActiveTab] = useState("arena");
  const [activeArenaPanel, setActiveArenaPanel] = useState("session");
  const [isPersonaEditorOpen, setIsPersonaEditorOpen] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState("");
  const [showSetupHistory, setShowSetupHistory] = useState(false);
  const reportMessages = useMemo(
    () =>
      (messages || []).filter(
        (message) => message && message.speakerId !== "orchestrator" && String(message.text || "").trim()
      ),
    [messages]
  );
  const hasReportData = reportMessages.length > 0;
  const hasCachedReport =
    Boolean(finalVerdict) &&
    String(finalVerdict.sessionId || "") === String(gameState.sessionId || "") &&
    String(finalVerdict.topic || "") === String(gameState.topic || "");

  useEffect(() => {
    if (token) bootstrapSession();
  }, [bootstrapSession, token]);

  useEffect(() => {
    const breakpoint = 1024;
    const evaluate = () => setSidebarCollapsed(window.innerWidth < breakpoint);
    evaluate();
    window.addEventListener("resize", evaluate);
    return () => window.removeEventListener("resize", evaluate);
  }, [setSidebarCollapsed]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleNewSession = () => {
    resetSession();
    setActiveTab("arena");
    setActiveArenaPanel("session");
    setShowSetupHistory(false);
  };

  const handleViewReport = async ({ forceRefresh = false } = {}) => {
    setActiveArenaPanel("report");
    if (!hasReportData) {
      setReportError("Start a discussion before generating a verdict.");
      return;
    }
    if (hasCachedReport && !forceRefresh) {
      setReportError("");
      return;
    }

    setReportError("");
    setIsGeneratingReport(true);
    try {
      await generateBoardroomVerdict({
        sessionId: gameState.sessionId,
        topic: gameState.topic,
        messages: reportMessages,
      });
    } catch (error) {
      setReportError(error.message || "Could not generate the verdict right now.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleDownloadReportPdf = () => {
    if (!hasCachedReport) {
      setReportError("Generate the verdict once before downloading the PDF.");
      return;
    }
    const safeTopic = String(gameState.topic || "session")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();
    downloadPdf(`report-${safeTopic || "session"}.pdf`, buildReportPdfSections(finalVerdict, gameState.topic));
  };

  const handleTabChange = (tabId) => {
    if (tabId === "boardroom") {
      setActiveTab("arena");
      return;
    }
    setActiveTab(tabId);
    if (tabId !== "arena") setActiveArenaPanel("session");
    if (tabId === "history") loadDiscussionHistory();
  };

  const handleOpenDiscussion = (entry) => {
    openHistoryDiscussion(entry);
    setActiveTab("arena");
    setActiveArenaPanel("session");
    setShowSetupHistory(false);
  };

  const renderPersonaEditor = () => (
    <PersonaEditor
      isOpen={isPersonaEditorOpen}
      onClose={() => setIsPersonaEditorOpen(false)}
      onCreated={async (agent) => {
        if (!agent?.id) return;
        await reloadAgents();
        toggleMember(agent.id);
      }}
    />
  );

  if (!token) return <AuthPage onAuthenticate={authenticate} />;

  if (gameState.setupPhase === "modeSelect") {
    return showSetupHistory ? (
      <div className="min-h-screen bg-[#f5f5f7] p-8">
        <div className="max-w-6xl mx-auto space-y-4">
          <Button variant="secondary" onClick={() => setShowSetupHistory(false)}>
            Back To Idea Validation
          </Button>
          <DiscussionHistory
            discussions={discussionHistory}
            isLoading={isLoadingHistory}
            onOpenDiscussion={handleOpenDiscussion}
          />
        </div>
      </div>
    ) : (
      <>
        <PhaseSelect
          onSelectPhase={setMode}
          onOpenHistory={() => {
            loadDiscussionHistory();
            setShowSetupHistory(true);
          }}
        />
        {renderPersonaEditor()}
      </>
    );
  }

  if (gameState.setupPhase === "topicSelect") {
    return (
      <>
        <TopicSelect onSelectTopic={setTopic} onBack={() => goToSetupPhase("modeSelect")} />
        {renderPersonaEditor()}
      </>
    );
  }

  if (gameState.setupPhase === "memberSelect") {
    return (
      <>
        <MemberSelect
          availableAgents={agents}
          selectedAgents={gameState.playerTeam.map((agent) => agent.id)}
          onToggleAgent={toggleMember}
          onConfirm={completeSetup}
          onBack={() => goToSetupPhase("topicSelect")}
          onOpenPersonaEditor={() => setIsPersonaEditorOpen(true)}
          maxSelection={maxMembers}
          onMaxSelectionChange={setMaxMembers}
          argumentLimit={argumentLimit}
          onArgumentLimitChange={setArgumentLimit}
          difficulty={difficulty}
          onDifficultyChange={setDifficulty}
        />
        {renderPersonaEditor()}
      </>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-100 font-sans text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        currentMode="boardroom"
        currentTopic={gameState.topic}
        currentMembers={gameState.playerTeam}
        onNewSession={handleNewSession}
        onSignOut={signOut}
        onOpenProfile={() => setActiveTab("profile")}
        theme={theme}
        onThemeToggle={toggleTheme}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={toggleSidebarCollapsed}
      />
      <div
        className={`relative flex h-full flex-1 flex-col overflow-hidden transition-all duration-200 ${
          sidebarCollapsed ? "ml-[72px]" : "ml-64"
        } dark:bg-slate-900`}
      >
        <ControlBar
          onConcludeDebate={handleViewReport}
          onNewSession={handleNewSession}
          isGeneratingReport={isGeneratingReport}
        />
        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === "profile" ? (
            <ProfilePage onBack={() => setActiveTab("arena")} />
          ) : activeTab === "history" ? (
            <DiscussionHistory
              discussions={discussionHistory}
              isLoading={isLoadingHistory}
              onOpenDiscussion={handleOpenDiscussion}
            />
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-center gap-2">
                {[
                  { id: "session", label: "Discussion" },
                  { id: "arguments", label: "Arguments" },
                  { id: "report", label: "Report" },
                ].map((panel) => (
                  <button
                    key={panel.id}
                    type="button"
                    onClick={() => {
                      setActiveArenaPanel(panel.id);
                      if (panel.id === "report" && !hasCachedReport && !isGeneratingReport && hasReportData) {
                        handleViewReport();
                      }
                    }}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                      activeArenaPanel === panel.id
                        ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {panel.label}
                  </button>
                ))}
              </div>
              {activeArenaPanel === "arguments" ? (
                <ArgumentsView
                  combatLog={reportMessages}
                  playerTeam={[]}
                  opponentTeam={gameState.playerTeam}
                  topic={gameState.topic}
                />
              ) : activeArenaPanel === "report" ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                        Idea Validation Report
                      </p>
                      <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                        {gameState.topic || "Untitled debate"}
                      </h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <Button
                        variant="secondary"
                        onClick={() => handleViewReport({ forceRefresh: true })}
                        loading={isGeneratingReport}
                        disabled={!hasReportData}
                      >
                        Refresh Report
                      </Button>
                      <Button variant="primary" onClick={handleDownloadReportPdf} disabled={!hasCachedReport || isGeneratingReport}>
                        Download PDF
                      </Button>
                    </div>
                  </div>
                  {reportError ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      {reportError}
                    </div>
                  ) : null}
                  {!hasReportData ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                      Start a discussion before generating a verdict.
                    </div>
                  ) : isGeneratingReport && !hasCachedReport ? (
                    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                      Generating report...
                    </div>
                  ) : (
                    <VerdictReportViewer verdict={hasCachedReport ? finalVerdict : null} mode="boardroom" topic={gameState.topic} />
                  )}
                </div>
              ) : (
                <BoardroomDashboard
                  topic={gameState.topic}
                  members={gameState.playerTeam}
                  onRequestVerdict={() => handleViewReport({ forceRefresh: true })}
                />
              )}
            </>
          )}
        </main>
      </div>
      {renderPersonaEditor()}
    </div>
  );
}

export default App;
