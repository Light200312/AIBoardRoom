import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, Pencil, Search, Trash2 } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { AgentCard } from "./AgentCard";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "./ui/Dialog";
import { useAppStore } from "../store/useAppStore";

// MemberSelect filters and selects council members during setup.
function MemberSelect({
  availableAgents,
  selectedAgents,
  onToggleAgent,
  onConfirm,
  onBack,
  onOpenPersonaEditor,
  maxSelection = 3,
  onMaxSelectionChange,
  argumentLimit = 10,
  onArgumentLimitChange,
  difficulty = "standard",
  onDifficultyChange
}) {
  const updateAgent = useAppStore((s) => s.updateAgent);
  const deleteAgent = useAppStore((s) => s.deleteAgent);
  const [searchQuery, setSearchQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("all");
  const [editingAgent, setEditingAgent] = useState(null);
  const [editDraft, setEditDraft] = useState({
    personalityTraits: "",
    backstoryLore: "",
    speechStyle: "",
    domain: "",
  });
  const [editError, setEditError] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const remaining = maxSelection - selectedAgents.length;
  const isComplete = remaining === 0;
  const domainLabel = useMemo(
    () => ({
      philosophy: "Philosophy",
      tech: "Tech",
      technology: "Technology",
      math: "Math",
      economics: "Economics",
      law: "Law",
      politics: "Politics",
      history: "History",
      science: "Science",
      business: "Business",
      finance: "Finance",
      ethics: "Ethics",
      operations: "Operations",
      other: "Other"
    }),
    []
  );
  const normalizeText = (value = "") => String(value || "").trim().toLowerCase();
  const boardroomConfig = {
    title: "Recommended Business Council",
    subtitle: "Investor, finance, market, tech, legal, ethics, economics, and ops experts for Idea Validation",
    topics: ["boardroom council"],
    domains: ["business", "finance", "technology", "law", "ethics", "economics", "operations"],
    terms: ["invest", "vc", "finance", "financial", "market", "startup", "business", "legal", "regulat", "ethic", "economic", "operations", "technical", "feasibility"],
    accent: {
      container: "border-indigo-300 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/40",
      title: "text-indigo-900 dark:text-indigo-100",
      subtitle: "text-indigo-700 dark:text-indigo-300",
      badge: "border-indigo-300 bg-indigo-100 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-100",
    },
  };
  const inferDomain = (agent) => {
    if (agent?.domain) return String(agent.domain).toLowerCase();
    const tagText = (agent.tags || []).map((t) => String(t).toLowerCase());
    if (tagText.includes("philosophy")) return "philosophy";
    if (tagText.includes("tech") || tagText.includes("technology")) return "tech";
    if (tagText.includes("math") || tagText.includes("mathematics")) return "math";
    if (tagText.includes("economics")) return "economics";
    if (tagText.includes("law") || tagText.includes("legal")) return "law";
    if (tagText.includes("politics") || tagText.includes("political")) return "politics";
    if (tagText.includes("history") || tagText.includes("historical")) return "history";
    if (tagText.includes("science") || tagText.includes("scientist")) return "science";

    const roleText = `${agent.role || ""} ${agent.description || ""}`.toLowerCase();
    if (roleText.includes("philosoph")) return "philosophy";
    if (roleText.includes("technolog") || roleText.includes("engineer") || roleText.includes("inventor")) return "tech";
    if (roleText.includes("math") || roleText.includes("statistic")) return "math";
    if (roleText.includes("econom")) return "economics";
    if (roleText.includes("law") || roleText.includes("legal") || roleText.includes("jurist")) return "law";
    if (roleText.includes("politic") || roleText.includes("strateg")) return "politics";
    if (roleText.includes("histor")) return "history";
    if (roleText.includes("science") || roleText.includes("scientist") || roleText.includes("physician")) return "science";
    return "other";
  };
  const isFeaturedBoardroomAgent = (agent) => {
    const sourceTopic = normalizeText(agent?.sourceTopic);
    const domain = normalizeText(agent?.domain);
    const haystack = [
      agent?.name,
      agent?.role,
      agent?.description,
      agent?.specialAbility,
      ...(Array.isArray(agent?.tags) ? agent.tags : []),
    ]
      .map((item) => normalizeText(item))
      .join(" ");

    return (
      boardroomConfig.topics.some((topic) => sourceTopic === topic) ||
      boardroomConfig.domains.some((candidateDomain) => domain === candidateDomain) ||
      boardroomConfig.terms.some((term) => haystack.includes(term))
    );
  };
  const availableDomains = [...new Set(availableAgents.map(inferDomain))];
  // Filter experts by searchable profile fields and domain.
  const domainFiltered = domainFilter === "all"
    ? availableAgents
    : availableAgents.filter((agent) => inferDomain(agent) === domainFilter);
  const query = searchQuery.toLowerCase();
  const filteredAgents = !searchQuery.trim()
    ? domainFiltered
    : domainFiltered.filter(
        (agent) => agent.name.toLowerCase().includes(query) || agent.role.toLowerCase().includes(query) || agent.era.toLowerCase().includes(query) || agent.description.toLowerCase().includes(query) || agent.specialAbility.toLowerCase().includes(query)
      );
  const featuredAgents = filteredAgents
    .filter(isFeaturedBoardroomAgent)
    .sort((left, right) => left.name.localeCompare(right.name));
  const featuredAgentIds = new Set(featuredAgents.map((agent) => agent.id));

  // Pre-select the core 4 (Investor, Financial, Market, Tech)
  // once, the first time this screen is entered with nothing selected yet.
  const hasAutoSelectedRef = useRef(false);
  useEffect(() => {
    if (hasAutoSelectedRef.current) return;
    if (selectedAgents.length > 0) {
      hasAutoSelectedRef.current = true;
      return;
    }
    const corePicks = ["brd-001", "brd-002", "brd-003", "brd-004"].filter((id) =>
      availableAgents.some((agent) => agent.id === id)
    );
    if (!corePicks.length) return;
    hasAutoSelectedRef.current = true;
    if (maxSelection < 4 && typeof onMaxSelectionChange === "function") {
      onMaxSelectionChange(4);
    }
    corePicks.slice(0, Math.max(maxSelection, 4)).forEach((id) => onToggleAgent(id));
  }, [availableAgents, selectedAgents.length, maxSelection, onToggleAgent, onMaxSelectionChange]);
  const regularAgents = filteredAgents.filter((agent) => !featuredAgentIds.has(agent.id));
  const groupedAgents = regularAgents.reduce((groups, agent) => {
    const key = inferDomain(agent);
    if (!groups[key]) groups[key] = [];
    groups[key].push(agent);
    return groups;
  }, {});
  const openEditor = (agent) => {
    setEditingAgent(agent);
    setEditDraft({
      personalityTraits: agent?.personalityTraits || "",
      backstoryLore: agent?.backstoryLore || "",
      speechStyle: agent?.speechStyle || "",
      domain: agent?.domain || "",
    });
    setEditError("");
  };

  const closeEditor = () => {
    setEditingAgent(null);
    setEditDraft({
      personalityTraits: "",
      backstoryLore: "",
      speechStyle: "",
      domain: "",
    });
    setEditError("");
    setEditLoading(false);
  };

  const handleSave = async () => {
    if (!editingAgent) return;
    setEditLoading(true);
    setEditError("");
    try {
      await updateAgent(editingAgent.id, {
        personalityTraits: editDraft.personalityTraits?.trim(),
        backstoryLore: editDraft.backstoryLore?.trim(),
        speechStyle: editDraft.speechStyle?.trim(),
        domain: editDraft.domain?.trim(),
      });
      closeEditor();
    } catch (e) {
      setEditError(e.message || "Update failed.");
      setEditLoading(false);
    }
  };

  const handleDelete = async (agent) => {
    const confirmed = window.confirm(`Delete ${agent.name}? This cannot be undone.`);
    if (!confirmed) return;
    try {
      await deleteAgent(agent.id);
    } catch (e) {
      setEditError(e.message || "Delete failed.");
    }
  };
  return <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-8 text-slate-900 dark:text-slate-100">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <Button
    variant="tertiary"
    leftIcon={<ChevronLeft className="w-4 h-4" />}
    onClick={onBack}
  >

            Back to Topics
          </Button>

          <div className="text-right">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Select Council Members
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-mono">
              {remaining > 0 ? `Select ${remaining} more members` : "Selection Complete"}
            </p>
          </div>
        </div>

        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="max-w-md w-full">
            <Input
              placeholder="Search experts by name, role, era..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              startAdornment={<Search className="w-4 h-4 text-slate-400" />}
            />
          </div>
          <div className="flex items-end gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-mono text-slate-500 dark:text-slate-400">Council size</label>
              <select
                className="h-10 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-700 dark:text-slate-200"
                value={maxSelection}
                onChange={(e) => onMaxSelectionChange?.(e.target.value)}
              >
                {[3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} members
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-mono text-slate-500 dark:text-slate-400">Arguments</label>
              <select
                className="h-10 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-700 dark:text-slate-200"
                value={argumentLimit}
                onChange={(e) => onArgumentLimitChange?.(e.target.value)}
              >
                <option value={10}>10 rounds</option>
                <option value={20}>20 rounds</option>
                <option value="infinite">Infinite</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-mono text-slate-500 dark:text-slate-400">Difficulty</label>
              <select
                className="h-10 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm text-slate-700 dark:text-slate-200"
                value={difficulty}
                onChange={(e) => onDifficultyChange?.(e.target.value)}
              >
                <option value="easy">Easy</option>
                <option value="standard">Standard</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            {onOpenPersonaEditor ? (
              <Button size="large" onClick={onOpenPersonaEditor}>
                Create Agent
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
              domainFilter === "all"
                ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
            onClick={() => setDomainFilter("all")}
          >
            All Domains
          </button>
          {availableDomains.map((domain) => (
            <button
              key={domain}
              type="button"
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                domainFilter === domain
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
              onClick={() => setDomainFilter(domain)}
            >
              {domainLabel[domain] || domain}
            </button>
          ))}
        </div>

        {searchQuery.trim() && <p className="text-xs font-mono text-slate-400 mb-4">
            {filteredAgents.length} expert
            {filteredAgents.length !== 1 ? "s" : ""} found
          </p>}

        <div className="space-y-8 mb-24">
          {selectedAgents.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Your Council
                </h3>
                <span className="text-sm text-slate-500 dark:text-slate-400 font-mono">
                  {selectedAgents.length} / {maxSelection} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-3">
                {selectedAgents.map((id) => {
                  const agent = availableAgents.find((a) => a.id === id);
                  if (!agent) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 pr-2"
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center font-mono text-xs font-bold flex-shrink-0">
                        {agent.avatarInitials}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {agent.name}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {agent.role}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="ml-2 flex-shrink-0 w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center transition-colors"
                        onClick={() => onToggleAgent(agent.id)}
                        title={`Remove ${agent.name}`}
                      >
                        <span className="text-lg leading-none">×</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {featuredAgents.length > 0 ? (
            <div className={`rounded-2xl border p-5 ${boardroomConfig.accent.container}`}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className={`text-base font-bold ${boardroomConfig.accent.title}`}>
                    {boardroomConfig.title}
                  </h3>
                  <p className={`text-sm ${boardroomConfig.accent.subtitle}`}>
                    {boardroomConfig.subtitle}
                  </p>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${boardroomConfig.accent.badge}`}>
                  Featured
                </span>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
                {featuredAgents.map((agent) => (
                  <div key={agent.id} className="relative ">
                    <div className="absolute left-2 top-2 z-10 rounded-full border border-white/70 bg-white/90 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-700 shadow-sm dark:border-slate-600 dark:bg-slate-900/90 dark:text-slate-200">
                      {agent.sourceTopic || "Featured"}
                    </div>
                    <div className="absolute right-2 top-2 z-10 flex gap-2">
                      <button
                        type="button"
                        className="rounded-full bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 shadow-sm hover:text-slate-900 dark:hover:text-white"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditor(agent);
                        }}
                        title="Edit persona fields"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="rounded-full bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 shadow-sm hover:text-red-600 dark:hover:text-red-400"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(agent);
                        }}
                        title="Delete agent"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <AgentCard
                      agent={agent}
                      isSelected={selectedAgents.includes(agent.id)}
                      onClick={() => onToggleAgent(agent.id)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {featuredAgents.length === 0 && Object.keys(groupedAgents).length === 0 ? (
            <div className="text-center py-12">
              <p className="text-slate-400 font-mono">
                No experts match "{searchQuery}"
              </p>
              <button
                className="mt-2 text-sm text-slate-500 underline hover:text-slate-700"
                onClick={() => setSearchQuery("")}
              >
                Clear search
              </button>
            </div>
          ) : (
            (domainFilter === "all" ? Object.keys(groupedAgents) : [domainFilter]).map((domainKey) => {
              const items = groupedAgents[domainKey] || [];
              if (!items.length) return null;
              return (
                <div key={domainKey}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-mono text-slate-600 uppercase tracking-wide">
                      {domainLabel[domainKey] || domainKey}
                    </h3>
                    <span className="text-xs text-slate-400">{items.length} members</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {items.map((agent) => (
                      <div key={agent.id} className="relative">
                        <div className="absolute right-2 top-2 z-10 flex gap-2">
                          <button
                            type="button"
                            className="rounded-full bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 shadow-sm hover:text-slate-900 dark:hover:text-white"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditor(agent);
                            }}
                            title="Edit persona fields"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="rounded-full bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 shadow-sm hover:text-red-600 dark:hover:text-red-400"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(agent);
                            }}
                            title="Delete agent"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <AgentCard
                          agent={agent}
                          isSelected={selectedAgents.includes(agent.id)}
                          onClick={() => onToggleAgent(agent.id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 p-6 shadow-lg z-20">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex -space-x-2">
                {selectedAgents.map((id) => {
    const agent = availableAgents.find((a) => a.id === id);
    return <div
      key={id}
      className="w-10 h-10 rounded-full border-2 border-white bg-slate-800 text-white flex items-center justify-center font-mono text-xs font-bold"
      title={agent?.name}
    >

                      {agent?.avatarInitials}
                    </div>;
  })}
                {Array(remaining).fill(0).map(
    (_, i) => <div
      key={`empty-${i}`}
      className="w-10 h-10 rounded-full border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700 border-dashed flex items-center justify-center text-slate-300 dark:text-slate-500"
    >

                      ?
                    </div>
  )}
              </div>
              <span className="text-sm text-slate-500 font-mono">
                {selectedAgents.length} / {maxSelection} Selected
              </span>
            </div>

            <Button
    size="large"
    disabled={!isComplete}
    onClick={onConfirm}
    rightIcon={<Check className="w-5 h-5" />}
  >

              Confirm Council
            </Button>
          </div>
        </div>
      </div>
      <Dialog isOpen={!!editingAgent} onClose={closeEditor} size="md">
        <DialogHeader>Edit Persona Fields</DialogHeader>
        <DialogContent className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{editingAgent?.name}</p>
            <p className="text-xs text-slate-500">{editingAgent?.role} - {editingAgent?.era}</p>
          </div>
          {editError ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {editError}
            </div>
          ) : null}
          <Input
            label="Personality traits"
            placeholder="Comma-separated traits"
            value={editDraft.personalityTraits}
            onChange={(e) => setEditDraft((d) => ({ ...d, personalityTraits: e.target.value }))}
          />
          <div className="space-y-1">
            <label className="text-xs font-mono text-slate-500">Backstory / lore</label>
            <textarea
              className="w-full min-h-[90px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-700 dark:text-slate-100"
              placeholder="1-2 sentences of background or lore"
              value={editDraft.backstoryLore}
              onChange={(e) => setEditDraft((d) => ({ ...d, backstoryLore: e.target.value }))}
            />
          </div>
          <Input
            label="Speech style"
            placeholder="Short voice/tone description"
            value={editDraft.speechStyle}
            onChange={(e) => setEditDraft((d) => ({ ...d, speechStyle: e.target.value }))}
          />
          <Input
            label="Domain"
            placeholder="business, finance, technology, law..."
            value={editDraft.domain}
            onChange={(e) => setEditDraft((d) => ({ ...d, domain: e.target.value }))}
          />
        </DialogContent>
        <DialogFooter>
          <Button variant="secondary" onClick={closeEditor} disabled={editLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} loading={editLoading}>
            Save Changes
          </Button>
        </DialogFooter>
      </Dialog>
    </div>;
}
export {
  MemberSelect
};
