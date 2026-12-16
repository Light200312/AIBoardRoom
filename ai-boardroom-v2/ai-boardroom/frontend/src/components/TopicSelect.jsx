import { useState } from "react";
import { ArrowRight, ChevronLeft, PenLine, Info, Check } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { TOPICS, DEBATE_TEMPERATURES } from "../data/boardroomData";

// TopicSelect configures debate temperature and topic before member selection.
function TopicSelect({ onSelectTopic, onBack }) {
  const [customTopic, setCustomTopic] = useState("");
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedTemp, setSelectedTemp] = useState(
    null
  );
  const [expandedInfo, setExpandedInfo] = useState(
    null
  );
  const topicOptions = TOPICS;
  const activeTopic = selectedTopic || (customTopic.trim() ? customTopic.trim() : null);
  const canContinue = activeTopic && selectedTemp;
  // Continue only when both a topic and temperature are selected.
  const handleContinue = () => {
    if (activeTopic && selectedTemp) {
      onSelectTopic(activeTopic, selectedTemp);
    }
  };
  return <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-8 text-slate-900 dark:text-slate-100">
      <div className="max-w-3xl mx-auto">
        <Button
    variant="tertiary"
    leftIcon={<ChevronLeft className="w-4 h-4" />}
    onClick={onBack}
    className="mb-8"
  >

          Back to Idea Validation
        </Button>

        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
            Configure Your Boardroom
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-mono">
            Set the topic and discussion style before entering the council.
          </p>
        </div>

        {
    /* ── STEP 1: Debate Temperature ── */
  }
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold font-mono flex items-center justify-center">
              1
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Debate Temperature
            </h2>
            {selectedTemp && <span className="ml-auto text-xs font-mono text-green-600 flex items-center gap-1">
                <Check className="w-3 h-3" /> Selected
              </span>}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {DEBATE_TEMPERATURES.map((temp) => {
    const isSelected = selectedTemp === temp.id;
    const isInfoOpen = expandedInfo === temp.id;
    return <div key={temp.id} className="flex flex-col gap-1">
                  <button
      onClick={() => {
        setSelectedTemp(temp.id);
        setExpandedInfo(null);
      }}
      className={`relative flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all text-center ${isSelected ? "border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500"}`}
    >

                    <span className="text-xl">{temp.emoji}</span>
                    <span className="text-[10px] font-bold leading-tight">
                      {temp.label}
                    </span>
                  </button>
                  <button
      onClick={(e) => {
        e.stopPropagation();
        setExpandedInfo(isInfoOpen ? null : temp.id);
      }}
      className="flex items-center justify-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 font-mono py-0.5"
    >

                    <Info className="w-3 h-3" />
                    info
                  </button>
                </div>;
  })}
          </div>

          {
    /* Info Popover */
  }
          {expandedInfo && (() => {
    const t = DEBATE_TEMPERATURES.find((t2) => t2.id === expandedInfo);
    return <div className="mt-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 text-sm space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <span>{t.emoji}</span>
                    <span>{t.label}</span>
                    <span className="text-slate-400 dark:text-slate-500 font-normal font-mono">
                      - {t.tagline}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="font-mono text-slate-400 dark:text-slate-500 uppercase block mb-0.5">
                        Goal
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">{t.goal}</span>
                    </div>
                    <div>
                      <span className="font-mono text-slate-400 dark:text-slate-500 uppercase block mb-0.5">
                        Tone
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">{t.tone}</span>
                    </div>
                    <div>
                      <span className="font-mono text-slate-400 dark:text-slate-500 uppercase block mb-0.5">
                        Focus
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">{t.focus}</span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 dark:text-slate-500 font-mono border-t border-slate-100 dark:border-slate-700 pt-2">
                    e.g. {t.example}
                  </div>
                </div>;
  })()}
        </div>

        {
    /* ── STEP 2: Topic ── */
  }
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold font-mono flex items-center justify-center">
              2
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Debate Topic
            </h2>
            {activeTopic && <span className="ml-auto text-xs font-mono text-green-600 flex items-center gap-1">
                <Check className="w-3 h-3" /> Selected
              </span>}
          </div>

          {
    /* Custom Topic Input */
  }
          <div
    className={`bg-white dark:bg-slate-800 p-5 rounded-xl border-2 border-dashed mb-6 transition-colors ${customTopic.trim() && !selectedTopic ? "border-slate-900 dark:border-slate-100" : "border-slate-300 dark:border-slate-700"}`}
  >

            <div className="flex items-center gap-2 mb-3">
              <PenLine className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Custom Topic
              </span>
            </div>
            <Input
    placeholder="e.g. Should we launch an affordable cloud kitchen?"
    value={customTopic}
	    onChange={(e) => {
	      setCustomTopic(e.target.value);
	      if (e.target.value.trim()) setSelectedTopic(null);
	    }}
	    onKeyDown={(e) => {
	      if (e.key === "Enter" && customTopic.trim() && selectedTemp)
	        handleContinue();
	    }}
	  />

          </div>

          {
    /* Divider */
  }
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Or choose a preset
            </span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
          </div>

          {
    /* Preset Topics */
  }
          <div className="space-y-3">
            {topicOptions.map((topic, idx) => {
    const isSelected = selectedTopic === topic;
    return <button
      key={idx}
      onClick={() => {
        setSelectedTopic(isSelected ? null : topic);
        setCustomTopic("");
      }}
      className={`w-full flex items-center justify-between p-4 rounded-lg border-2 transition-all text-left ${isSelected ? "border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500"}`}
    >

                  <div className="flex items-center gap-4">
                    <span
      className={`w-8 h-8 rounded-md flex items-center justify-center font-mono font-bold text-sm flex-shrink-0 ${isSelected ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100" : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300"}`}
    >

                      {idx + 1}
                    </span>
                    <span className="font-medium">{topic}</span>
                  </div>
                  {isSelected ? <Check className="w-4 h-4 flex-shrink-0" /> : <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-500 flex-shrink-0" />}
                </button>;
  })}
          </div>
        </div>

        {
    /* ── Continue CTA ── */
  }
        <div
    className={`sticky bottom-6 transition-all ${canContinue ? "opacity-100" : "opacity-50 pointer-events-none"}`}
  >

	          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-md flex items-center justify-between">
	            <div className="text-sm text-slate-600 dark:text-slate-300">
	              {selectedTemp && activeTopic ? (
                  <span className="font-mono">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {DEBATE_TEMPERATURES.find((temperature) => temperature.id === selectedTemp)?.emoji}{" "}
                      {DEBATE_TEMPERATURES.find((temperature) => temperature.id === selectedTemp)?.label}
                    </span>
                    {" · "}
                    <span className="inline-block max-w-xs truncate align-bottom text-slate-500 dark:text-slate-400">
                      {activeTopic}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-slate-400 dark:text-slate-500">
                    {!selectedTemp && !activeTopic
                      ? "Select temperature and topic to continue"
                      : !selectedTemp
                        ? "Select a temperature to continue"
                        : "Select a topic to continue"}
                  </span>
                )}
	            </div>
            <Button
    size="medium"
    disabled={!canContinue}
    rightIcon={<ArrowRight className="w-4 h-4" />}
    onClick={handleContinue}
  >

	              Select Members
	            </Button>
          </div>
        </div>
      </div>
    </div>;
}
export {
  TopicSelect
};
