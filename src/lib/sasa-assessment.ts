import type { SasaStatus, SasaStatusCategory } from "./sasa-prompt";

export const ASSESSMENT_VERSION = "evidence-v2" as const;

export type AssessmentMessage = {
  role: "user" | "assistant";
  content: string;
  createdAt?: string | null;
};

type CategoryDefinition = {
  name: string;
  aliases: string[];
  positive: RegExp[];
  negative: RegExp[];
  recommendation: string;
  priority: number;
};

type Observation = {
  category: string;
  score: number;
  weight: number;
  excerpt: string;
  createdAt?: string | null;
  kind: "direct" | "signal";
};

export type PsychologicalPattern = {
  id: string;
  label: string;
  count: number;
  example: string;
};

const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  {
    name: "RECOVERY STATUS",
    aliases: ["SLEEP", "SLEEP QUALITY", "RECOVERY"],
    positive: [/\bslept well\b/i, /\brested\b/i, /\brecovered\b/i, /\brefreshed\b/i],
    negative: [/\binsomnia\b/i, /\bsleep[ -]deprived\b/i, /\bcould(?: not|n't) sleep\b/i, /\btired\b/i, /\bexhausted\b/i, /\bfatigue\b/i, /\bburn(?:ed|t)? ?out\b/i],
    recommendation: "Protect a consistent sleep window before adding more demands.",
    priority: 100,
  },
  {
    name: "MENTAL SHARPNESS",
    aliases: ["FOCUS", "CONCENTRATION", "MENTAL CLARITY"],
    positive: [/\bfocus(?:ed)?\b/i, /\bconcentrat(?:ed|ion)\b/i, /\bclear[ -]headed\b/i, /\bdeep work\b/i, /\bproductive\b/i, /\blearned\b/i, /\bsolved\b/i, /\bunderstood\b/i],
    negative: [/\bbrain fog\b/i, /\bfoggy\b/i, /\bdistract(?:ed|ion)\b/i, /\bcan(?:not|'t) focus\b/i, /\bconfused\b/i, /\bprocrastinat(?:ed|ing|ion)\b/i],
    recommendation: "Use one small, timed focus block and remove its easiest distraction.",
    priority: 95,
  },
  {
    name: "STRESS RESILIENCE",
    aliases: ["STRESS LOAD", "STRESS MANAGEMENT", "STRESS CONTROL"],
    positive: [/\bcalm\b/i, /\bmanaged (?:my )?stress\b/i, /\bhandled (?:the )?stress\b/i, /\brelaxed\b/i, /\bgrounded\b/i, /\bcoped\b/i, /\bmeditat(?:ed|ion)\b/i],
    negative: [/\bstressed\b/i, /\bstressful\b/i, /\boverwhelmed\b/i, /\banxious\b/i, /\banxiety\b/i, /\bpanic\b/i, /\bpressure\b/i, /\bburn(?:ed|t)? ?out\b/i],
    recommendation: "Name the largest controllable stressor and reduce one demand around it.",
    priority: 90,
  },
  {
    name: "GOAL MOMENTUM",
    aliases: ["MOMENTUM", "DISCIPLINE", "CONSISTENCY"],
    positive: [/\bachieved\b/i, /\bfinished\b/i, /\bcompleted\b/i, /\bprogress\b/i, /\bconsistent\b/i, /\bwin\b/i, /\baccomplished\b/i, /\bon track\b/i],
    negative: [/\bstuck\b/i, /\bgave up\b/i, /\bmissed\b/i, /\bprocrastinat(?:ed|ing|ion)\b/i, /\bbehind\b/i, /\bfailed\b/i, /\boff track\b/i, /\bno progress\b/i],
    recommendation: "Choose the smallest repeatable action that would count as forward motion today.",
    priority: 85,
  },
  {
    name: "SOCIAL BATTERY",
    aliases: ["SOCIAL ENERGY", "CONNECTION", "RELATIONSHIPS"],
    positive: [/\bsociali[sz]ed\b/i, /\bconnected\b/i, /\bsupported\b/i, /\bfriend(?:s)?\b/i, /\bfamily\b/i, /\bpartner\b/i, /\bteam\b/i, /\bmeaningful conversation\b/i],
    negative: [/\blonely\b/i, /\bisolated\b/i, /\bargument\b/i, /\bconflict\b/i, /\brejected\b/i, /\bsocially drained\b/i],
    recommendation: "Keep one supportive contact close and make the next interaction low-pressure.",
    priority: 80,
  },
  {
    name: "PHYSICAL CONDITION",
    aliases: ["PHYSICAL", "FITNESS", "STRENGTH", "ENDURANCE"],
    positive: [/\bwork(?:ed|ing)? out\b/i, /\bgym\b/i, /\bexercis(?:e|ed|ing)\b/i, /\btrain(?:ed|ing)\b/i, /\bran\b/i, /\bwalked\b/i, /\bcycled\b/i, /\bstronger\b/i, /\bpersonal record\b/i],
    negative: [/\bskipped (?:the )?gym\b/i, /\bsedentary\b/i, /\binjur(?:ed|y)\b/i, /\bpain\b/i, /\bno exercise\b/i, /\binactive\b/i],
    recommendation: "Match the next session to current recovery instead of forcing an ideal workout.",
    priority: 75,
  },
  {
    name: "NUTRITIONAL FUEL",
    aliases: ["NUTRITION", "HYDRATION", "DIET"],
    positive: [/\bate well\b/i, /\bhealthy meal\b/i, /\bbalanced meal\b/i, /\bprotein\b/i, /\bhydrated\b/i, /\bdrank water\b/i, /\bcooked\b/i, /\bnutritious\b/i],
    negative: [/\bskipped (?:a )?meal\b/i, /\bjunk food\b/i, /\bfast food\b/i, /\bdehydrated\b/i, /\bno water\b/i, /\boverate\b/i, /\bbinged\b/i],
    recommendation: "Make the next meal or drink an easy nutritional upgrade rather than a perfect reset.",
    priority: 70,
  },
  {
    name: "EMOTIONAL REGULATION",
    aliases: ["EMOTIONAL INTELLIGENCE", "MOOD", "EQ"],
    positive: [/\bregulated\b/i, /\bmindful\b/i, /\breframed\b/i, /\baccepted\b/i, /\bself[ -]compassion\b/i, /\bjournal(?:ed|ing)\b/i, /\bcalmed down\b/i],
    negative: [/\bspiral(?:ing|led)?\b/i, /\bangry\b/i, /\bfurious\b/i, /\birritable\b/i, /\bmood swing\b/i, /\bhate myself\b/i, /\bself[ -]critical\b/i, /\bworthless\b/i, /\bhopeless\b/i],
    recommendation: "Separate the feeling from the next action, then respond to the need underneath it.",
    priority: 65,
  },
  {
    name: "ACADEMIC PROWESS",
    aliases: ["ACADEMICS", "STUDY", "LEARNING", "META LEARNING"],
    positive: [/\bstudied\b/i, /\bstudy session\b/i, /\bpassed\b/i, /\bgood grade\b/i, /\bassignment\b/i, /\bresearch\b/i, /\blearned\b/i],
    negative: [/\bfailed (?:the )?(?:exam|test)\b/i, /\bbehind on\b/i, /\bdid(?: not|n't) study\b/i, /\bmissed assignment\b/i],
    recommendation: "Turn the next academic task into a specific output, such as ten questions or one page.",
    priority: 60,
  },
  {
    name: "FINANCIAL STABILITY",
    aliases: ["WEALTH LEVEL", "FINANCE", "FINANCES", "MONEY"],
    positive: [/\bsaved\b/i, /\bbudget(?:ed)?\b/i, /\bpaid off\b/i, /\bincome\b/i, /\binvested\b/i, /\bwithin budget\b/i],
    negative: [/\bdebt\b/i, /\boverspent\b/i, /\boverdrawn\b/i, /\bbroke\b/i, /\bcan(?:not|'t) afford\b/i],
    recommendation: "Review one recurring expense and make one concrete adjustment before new spending.",
    priority: 55,
  },
];

const PATTERN_DEFINITIONS = [
  { id: "self-criticism", label: "Harsh self-judgment", patterns: [/\bhate myself\b/i, /\bnot good enough\b/i, /\bi(?:'m| am) (?:a )?(?:failure|useless|worthless)\b/i, /\bi suck\b/i] },
  { id: "avoidance", label: "Avoidance or delayed action", patterns: [/\bprocrastinat(?:ed|ing|ion)\b/i, /\bavoid(?:ed|ing)\b/i, /\bput (?:it|this) off\b/i] },
  { id: "all-or-nothing", label: "All-or-nothing language", patterns: [/\balways fail\b/i, /\bnever works\b/i, /\bruined everything\b/i, /\bcompletely failed\b/i, /\ball or nothing\b/i] },
  { id: "worry", label: "Worry and rumination", patterns: [/\boverthinking\b/i, /\bruminat(?:ing|ion)\b/i, /\bcan(?:not|'t) stop worrying\b/i, /\banxious\b/i, /\bpanic\b/i] },
  { id: "recovery-strain", label: "Recovery strain", patterns: [/\bexhausted\b/i, /\bsleep[ -]deprived\b/i, /\binsomnia\b/i, /\bburn(?:ed|t)? ?out\b/i, /\bfatigue\b/i] },
  { id: "support", label: "Support and connection", patterns: [/\bsupported\b/i, /\bfriend(?:s)?\b/i, /\bfamily\b/i, /\bpartner\b/i, /\basked for help\b/i] },
  { id: "coping", label: "Active coping", patterns: [/\bmeditat(?:ed|ion)\b/i, /\bjournal(?:ed|ing)\b/i, /\breframed\b/i, /\btook a break\b/i, /\basked for help\b/i, /\bmade a plan\b/i] },
  { id: "agency", label: "Goal-directed action", patterns: [/\bfinished\b/i, /\bcompleted\b/i, /\bprogress\b/i, /\bconsistent\b/i, /\bachieved\b/i, /\bstuck with\b/i] },
] as const;

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeName(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

function cleanExcerpt(content: string, max = 150): string {
  const cleaned = content
    .replace(/```status[\s\S]*?```/gi, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "[image]")
    .replace(/\[\[audio:[^\]]+\]\]/g, "[audio]")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "[attachment]";
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function hashParts(parts: string[]): string {
  let hash = 2166136261;
  const input = parts.join("\u001f");
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${(hash >>> 0).toString(36)}:${parts.length}`;
}

function countMatches(patterns: RegExp[], content: string): number {
  return patterns.reduce((count, pattern) => count + (pattern.test(content) ? 1 : 0), 0);
}

function directObservations(message: AssessmentMessage, index: number): Observation[] {
  const content = message.content;
  const observations: Observation[] = [];
  const excerpt = cleanExcerpt(content);
  const createdAt = message.createdAt;
  const add = (category: string, score: number, weight = 4) => {
    observations.push({ category, score: clamp(score), weight, excerpt, createdAt, kind: "direct" });
  };

  const sleep = content.match(/\bSleep:\s*(\d{1,2}(?:\.\d+)?)h(?:\s*,\s*quality\s*(\d{1,2})\s*\/\s*10)?/i);
  if (sleep) {
    const hours = Number(sleep[1]);
    const quality = sleep[2] == null ? null : clamp(Number(sleep[2]), 0, 10);
    add("RECOVERY STATUS", quality == null ? clamp((hours / 8) * 100) : quality * 10, 5);
  }

  const social = content.match(/\bSocial energy:\s*(\d{1,2})\s*\/\s*10/i);
  if (social) add("SOCIAL BATTERY", clamp(Number(social[1]), 0, 10) * 10, 4);

  const metric = /\b(focus|mental clarity|stress|energy|mood|confidence)\s*(?:was|is|:|=)?\s*(\d{1,2})\s*(?:\/\s*10|out of 10)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = metric.exec(content)) !== null) {
    const label = (match[1] ?? "").toLowerCase();
    const value = clamp(Number(match[2]), 0, 10) * 10;
    if (label === "focus" || label === "mental clarity") add("MENTAL SHARPNESS", value, 5);
    if (label === "stress") add("STRESS RESILIENCE", 100 - value, 5);
    const prefix = content.slice(Math.max(0, match.index - 8), match.index).toLowerCase();
    if (label === "energy" && !prefix.endsWith("social ")) add("RECOVERY STATUS", value, 3);
    if (label === "mood") add("EMOTIONAL REGULATION", value, 3);
    if (label === "confidence") add("GOAL MOMENTUM", value, 3);
  }

  // Stable fallback key for engines that receive undated local messages.
  if (observations.length > 0 && index < 0) return observations.slice(0, 8);
  return observations.slice(0, 12);
}

function extractObservations(messages: AssessmentMessage[]): Observation[] {
  const observations: Observation[] = [];
  messages.forEach((message, index) => {
    if (message.role !== "user") return;
    const content = message.content.slice(0, 100_000);
    const direct = directObservations(message, index);
    observations.push(...direct);
    for (const definition of CATEGORY_DEFINITIONS) {
      // A structured check-in is stronger than its own keyword echo.
      if (direct.some((observation) => observation.category === definition.name)) continue;
      const positive = countMatches(definition.positive, content);
      const negative = countMatches(definition.negative, content);
      if (positive + negative === 0) continue;
      const difference = positive - negative;
      observations.push({
        category: definition.name,
        score: clamp(50 + difference * 14, 10, 90),
        weight: 0.45 + (positive + negative) * 0.25,
        excerpt: cleanExcerpt(content),
        createdAt: message.createdAt,
        kind: "signal",
      });
    }
  });
  return observations;
}

function definitionFor(name: string): CategoryDefinition | undefined {
  const normalized = normalizeName(name);
  return CATEGORY_DEFINITIONS.find((definition) =>
    normalizeName(definition.name) === normalized || definition.aliases.some((alias) => normalizeName(alias) === normalized),
  );
}

function observationSignature(observations: Observation[]): string {
  return hashParts(observations.map((observation) =>
    [observation.category, observation.score, observation.weight, observation.excerpt, observation.createdAt ?? "", observation.kind].join(":"),
  ));
}

function recencyWeight(observation: Observation, position: number, total: number, referenceTime: number): number {
  if (observation.createdAt && referenceTime > 0) {
    const timestamp = Date.parse(observation.createdAt);
    if (Number.isFinite(timestamp)) {
      const ageDays = Math.max(0, (referenceTime - timestamp) / 86_400_000);
      return 0.4 + 0.6 * Math.exp(-ageDays / 75);
    }
  }
  return total <= 1 ? 1 : 0.65 + 0.35 * (position / Math.max(1, total - 1));
}

function confidenceLabel(confidence: number): string {
  if (confidence >= 0.72) return "high confidence";
  if (confidence >= 0.42) return "growing confidence";
  return "early estimate";
}

function scoreBand(score: number): string {
  if (score >= 80) return "Strong";
  if (score >= 65) return "Steady";
  if (score >= 50) return "Developing";
  if (score >= 35) return "Strained";
  return "Needs support";
}

export function detectPsychologicalPatterns(messages: AssessmentMessage[]): PsychologicalPattern[] {
  const userMessages = messages.filter((message) => message.role === "user");
  const patterns: PsychologicalPattern[] = [];
  for (const definition of PATTERN_DEFINITIONS) {
    const matches = userMessages.filter((message) => countMatches([...definition.patterns], message.content) > 0);
    const latest = matches[matches.length - 1];
    if (!latest) continue;
    patterns.push({
      id: definition.id,
      label: definition.label,
      count: matches.length,
      example: cleanExcerpt(latest.content, 130),
    });
  }
  return patterns.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function fallbackAnalysis(
  status: Omit<SasaStatus, "analysis">,
  observations: Observation[],
  patterns: PsychologicalPattern[],
): string {
  const sentences = [
    `This reading uses ${observations.length} self-reported signal${observations.length === 1 ? "" : "s"} across ${status.sampleSize ?? 0} user messages.`,
    `Overall confidence is ${confidenceLabel(status.confidence ?? 0)}, so weak evidence stays a cautious estimate rather than a dramatic judgment.`,
  ];
  const calibrated = status.categories.filter((category) => (category.dataPoints ?? 0) > 0);
  const strongest = [...calibrated].sort((a, b) => b.score - a.score)[0];
  const weakest = [...calibrated].sort((a, b) => a.score - b.score)[0];
  if (strongest) sentences.push(`${strongest.name} is currently the strongest evidenced area at ${strongest.score}/100.`);
  if (weakest && weakest.name !== strongest?.name) sentences.push(`${weakest.name} deserves the most attention at ${weakest.score}/100, based on the available check-ins.`);
  const pattern = patterns[0];
  if (pattern) sentences.push(`The most repeated conversational pattern is ${pattern.label.toLowerCase()}, appearing in ${pattern.count} message${pattern.count === 1 ? "" : "s"}.`);
  sentences.push("Each category remains fixed until new evidence for that category appears.");
  if (weakest) {
    const definition = definitionFor(weakest.name);
    if (definition) sentences.push(definition.recommendation);
  }
  sentences.push("This is a reflective dashboard, not a clinical or diagnostic assessment.");
  return sentences.join(" ");
}

export function buildSasaAssessment({
  messages,
  previous = null,
}: {
  messages: AssessmentMessage[];
  previous?: SasaStatus | null;
}): SasaStatus {
  const userMessages = messages.filter((message) => message.role === "user");
  const sourceSignature = hashParts(userMessages.map((message) => `${message.content}:${message.createdAt ?? ""}`));
  const previousCategories = Array.isArray(previous?.categories) ? previous.categories : [];
  const previousIsCalibrated = previous?.assessmentVersion === ASSESSMENT_VERSION;

  if (previousIsCalibrated && previous.sourceSignature === sourceSignature) {
    return {
      ...previous,
      categories: previousCategories.map((category) => ({ ...category, evidence: category.evidence ? [...category.evidence] : undefined })),
    };
  }

  const observations = extractObservations(messages);
  const referenceTime = userMessages.reduce((latest, message) => {
    const timestamp = message.createdAt ? Date.parse(message.createdAt) : 0;
    return Number.isFinite(timestamp) ? Math.max(latest, timestamp) : latest;
  }, 0);
  const patterns = detectPsychologicalPatterns(messages);
  const categories: SasaStatusCategory[] = CATEGORY_DEFINITIONS.map((definition) => {
    const own = observations.filter((observation) => observation.category === definition.name);
    const evidenceSignature = observationSignature(own);
    const previousIndex = previousCategories.findIndex((category) => definitionFor(category.name)?.name === definition.name);
    const previousCategory = previousIndex >= 0 ? previousCategories[previousIndex] : undefined;

    if (previousIsCalibrated && previousCategory?.evidenceSignature === evidenceSignature) {
      return { ...previousCategory, name: definition.name, evidenceSignature };
    }

    let weightTotal = 0;
    let weightedScore = 0;
    own.forEach((observation, index) => {
      const weight = observation.weight * recencyWeight(observation, index, own.length, referenceTime);
      weightTotal += weight;
      weightedScore += observation.score * weight;
    });
    const confidence = weightTotal > 0
      ? Math.round(Math.min(0.95, 0.12 + Math.log1p(weightTotal) / 3.2) * 100) / 100
      : 0;
    const rawTarget = weightTotal > 0 ? weightedScore / weightTotal : 50;
    const evidenceTarget = 50 + (rawTarget - 50) * Math.min(1, weightTotal / 3);
    const previousScore = previousIsCalibrated && typeof previousCategory?.score === "number"
      ? clamp(previousCategory.score)
      : null;
    let score = Math.round(evidenceTarget);
    if (previousScore != null) {
      const blend = 0.22 + confidence * 0.35;
      const maxDelta = 3 + Math.round(confidence * 9);
      score = Math.round(clamp(previousScore + (evidenceTarget - previousScore) * blend, previousScore - maxDelta, previousScore + maxDelta));
    }
    const delta = previousScore == null ? 0 : score - previousScore;
    const evidence = own.slice(-2).map((observation) => observation.excerpt);
    return {
      name: definition.name,
      score,
      trend: delta > 1 ? "up" : delta < -1 ? "down" : "stable",
      descriptor: weightTotal > 0
        ? `${scoreBand(score)} · ${own.length} signal${own.length === 1 ? "" : "s"} · ${confidenceLabel(confidence)}`
        : "Neutral baseline · needs self-reported evidence",
      confidence,
      dataPoints: own.length,
      evidence,
      evidenceSignature,
    };
  });

  const ranked = [...categories].sort((a, b) => {
    const aDefinition = definitionFor(a.name);
    const bDefinition = definitionFor(b.name);
    const interestA = (a.dataPoints ?? 0) * 10 + (aDefinition?.priority ?? 0) / 100;
    const interestB = (b.dataPoints ?? 0) * 10 + (bDefinition?.priority ?? 0) / 100;
    return interestB - interestA || a.name.localeCompare(b.name);
  });
  const selected = ranked.slice(0, 5);
  const totalWeight = selected.reduce((sum, category) => sum + 0.2 + (category.confidence ?? 0), 0);
  const overall = Math.round(selected.reduce((sum, category) => sum + category.score * (0.2 + (category.confidence ?? 0)), 0) / Math.max(0.001, totalWeight));
  const dataPoints = selected.reduce((sum, category) => sum + (category.dataPoints ?? 0), 0);
  const confidence = Math.round((selected.reduce((sum, category) => sum + (category.confidence ?? 0), 0) / selected.length) * 100) / 100;
  const status: SasaStatus["status"] = dataPoints < 2 || overall >= 60
    ? overall >= 80 ? "OPTIMAL" : "FUNCTIONAL"
    : overall >= 40 ? "DEGRADED" : "CRITICAL";

  const withoutAnalysis: Omit<SasaStatus, "analysis"> = {
    title: previous?.title ?? "SASA STATUS WINDOW",
    subject: previous?.subject,
    categories: selected,
    overall,
    status,
    assessmentVersion: ASSESSMENT_VERSION,
    sourceSignature,
    confidence,
    sampleSize: userMessages.length,
    dataPoints,
    patterns: patterns.slice(0, 4).map((pattern) => pattern.label),
  };
  return { ...withoutAnalysis, analysis: fallbackAnalysis(withoutAnalysis, observations, patterns) };
}

function emotionalTrajectory(messages: AssessmentMessage[]): string {
  const userMessages = messages.filter((message) => message.role === "user");
  if (userMessages.length < 4) return "Not enough messages for a trajectory.";
  const positive = [/\bhappy\b/i, /\bcalm\b/i, /\bprogress\b/i, /\bconfident\b/i, /\bexcited\b/i, /\bproud\b/i, /\bbetter\b/i, /\bgood\b/i];
  const negative = [/\bsad\b/i, /\bstressed\b/i, /\banxious\b/i, /\bangry\b/i, /\btired\b/i, /\boverwhelmed\b/i, /\bworse\b/i, /\bafraid\b/i];
  const values = userMessages.map((message) => countMatches(positive, message.content) - countMatches(negative, message.content));
  const midpoint = Math.floor(values.length / 2);
  const average = (items: number[]) => items.reduce((sum, value) => sum + value, 0) / Math.max(1, items.length);
  const delta = average(values.slice(midpoint)) - average(values.slice(0, midpoint));
  if (delta > 0.35) return "More constructive or positive language in recent messages.";
  if (delta < -0.35) return "More strain or negative language in recent messages.";
  return "No clear directional shift in emotional language.";
}

export function buildAssessmentPromptContext(
  status: SasaStatus,
  messages: AssessmentMessage[],
  summaries: string[] = [],
): string {
  const patterns = detectPsychologicalPatterns(messages);
  const goals = messages
    .filter((message) => message.role === "user" && /\b(goal|want to|trying to|plan to|need to|working on|mission)\b/i.test(message.content))
    .slice(-4)
    .map((message) => cleanExcerpt(message.content, 170));
  const patternText = patterns.length
    ? patterns.slice(0, 8).map((pattern) => `- ${pattern.label}: ${pattern.count} messages. Latest evidence: "${pattern.example}"`).join("\n")
    : "- No repeated psychological language pattern has enough evidence yet.";
  const summaryText = summaries.filter(Boolean).join("\n\n").slice(0, 5000);
  return `## Longitudinal assessment evidence
- Scope: ${status.sampleSize ?? 0} user messages across the account, not assistant guesses.
- Assessment version: ${ASSESSMENT_VERSION}.
- Overall confidence: ${Math.round((status.confidence ?? 0) * 100)}%.
- Emotional-language trajectory: ${emotionalTrajectory(messages)}

## Recurring behavioral and cognitive patterns
These are conversational cues, never diagnoses:
${patternText}

## Goals and stated intentions
${goals.length ? goals.map((goal) => `- "${goal}"`).join("\n") : "- No explicit goals captured yet."}

## Canonical status JSON
${JSON.stringify(status)}

${summaryText ? `## Cross-chat memory summaries\n${summaryText}` : ""}`;
}

export function mergeGeneratedAnalysis(canonical: SasaStatus, generated: SasaStatus): SasaStatus {
  return {
    ...canonical,
    title: typeof generated.title === "string" ? generated.title.slice(0, 80) : canonical.title,
    subject: typeof generated.subject === "string" ? generated.subject.slice(0, 80) : canonical.subject,
    analysis: typeof generated.analysis === "string" && generated.analysis.trim()
      ? generated.analysis.trim().slice(0, 6000)
      : canonical.analysis,
  };
}
