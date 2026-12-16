// Discussion styles available during Boardroom setup.
const DEBATE_TEMPERATURES = [
  {
    id: "hostile",
    label: "Hostile",
    emoji: "\u{1F525}",
    tagline: "Defeat and dominate",
    goal: "Defeat and dominate",
    tone: "Interrupting, mocking, personal attacks",
    focus: "Winning at all costs",
    example: "Shouting matches on heated political panels"
  },
  {
    id: "adversarial",
    label: "Adversarial",
    emoji: "\u2694\uFE0F",
    tagline: "Win through strong counter-arguments",
    goal: "Win through strong counter-arguments",
    tone: "Sharp, intense, but mostly issue-focused",
    focus: "Exposing flaws in the opponent's logic",
    example: "Less personal than hostile, but still very aggressive"
  },
  {
    id: "competitive",
    label: "Competitive",
    emoji: "\u{1F3AF}",
    tagline: "Outperform within structured rules",
    goal: "Outperform within structured rules",
    tone: "Controlled but firm",
    focus: "Logic, evidence, rebuttals",
    example: "School or university debate competitions"
  },
  {
    id: "analytical",
    label: "Analytical",
    emoji: "\u{1F9E0}",
    tagline: "Test ideas rigorously",
    goal: "Test ideas rigorously",
    tone: "Calm but probing",
    focus: "Questioning assumptions and reasoning",
    example: "Academic discussions and peer review"
  },
  {
    id: "dialectical",
    label: "Dialectical",
    emoji: "\u{1F91D}",
    tagline: "Arrive at deeper truth together",
    goal: "Arrive at deeper truth together",
    tone: "Curious, respectful",
    focus: "Asking guiding questions rather than attacking",
    example: "Inspired by the Socratic method"
  },
  {
    id: "collaborative",
    label: "Collaborative",
    emoji: "\u{1F4AC}",
    tagline: "Understand multiple perspectives",
    goal: "Understand multiple perspectives",
    tone: "Open-minded and thoughtful",
    focus: "Building on each other's ideas",
    example: "Research teams or brainstorming sessions"
  },
  {
    id: "reflective",
    label: "Reflective",
    emoji: "\u{1F33F}",
    tagline: "Share views without pressure",
    goal: "Share views without pressure",
    tone: "Relaxed and personal",
    focus: "Exchange of experiences rather than winning",
    example: "A calm discussion between friends"
  }
];

const TOPICS = [
  "Should AI be granted legal personhood?",
  "Is universal basic income inevitable?",
  "Does absolute power always corrupt?",
  "Is privacy a relic of the past?",
  "Should humanity colonize Mars?"
];

export { DEBATE_TEMPERATURES, TOPICS };
