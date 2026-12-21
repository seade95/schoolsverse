export const LEVEL_KEYS = ["creche", "kg", "nursery", "primary", "jss", "sss"] as const;
export type LevelKey = (typeof LEVEL_KEYS)[number];

export type LevelGroup = "early" | "primary" | "secondary";
export type GradingMode = "developmental" | "primary" | "waec";

export interface LevelDef {
  key: LevelKey;
  label: string;
  shortLabel: string;
  group: LevelGroup;
  grading: GradingMode;
  reportTemplate: "early_years" | "primary" | "secondary";
  description: string;
  classes: string[];
  subjects: { name: string; code: string; stream?: "science" | "arts" | "commercial" | "general"; core?: boolean }[];
  image: string;
}

const t = (name: string, code: string, stream: "science" | "arts" | "commercial" | "general" = "general", core = true) => ({
  name,
  code,
  stream,
  core,
});

export const LEVELS: Record<LevelKey, LevelDef> = {
  creche: {
    key: "creche",
    label: "Creche",
    shortLabel: "Creche",
    group: "early",
    grading: "developmental",
    reportTemplate: "early_years",
    description: "Day-care and early stimulation for ages 0–2 with milestone tracking and daily care notes.",
    classes: ["Creche"],
    subjects: [
      { name: "Sensory & Motor Play", code: "SMP" },
      { name: "Language & Communication", code: "LANG" },
      { name: "Social & Emotional Development", code: "SED" },
      { name: "Music & Movement", code: "MUS" },
    ],
    image: "/images/level-creche.jpg",
  },
  kg: {
    key: "kg",
    label: "Kindergarten",
    shortLabel: "KG",
    group: "early",
    grading: "developmental",
    reportTemplate: "early_years",
    description: "Play-based kindergarten with observation checklists, milestones and teacher remarks.",
    classes: ["KG 1", "KG 2"],
    subjects: [
      { name: "Literacy & Phonics", code: "LIT" },
      { name: "Numeracy", code: "NUM" },
      { name: "Rhymes & Music", code: "RHY" },
      { name: "Creative Arts", code: "CRA" },
      { name: "Physical Development", code: "PHD" },
      { name: "Social Habits", code: "SOC" },
    ],
    image: "/images/level-kg.jpg",
  },
  nursery: {
    key: "nursery",
    label: "Nursery",
    shortLabel: "Nursery",
    group: "early",
    grading: "developmental",
    reportTemplate: "early_years",
    description: "Nursery classes with developmental assessments, skills rubrics and parent-friendly remarks.",
    classes: ["Nursery 1", "Nursery 2"],
    subjects: [
      { name: "Early Literacy", code: "ELIT" },
      { name: "Early Numeracy", code: "ENUM" },
      { name: "Rhymes & Music", code: "RHY" },
      { name: "Creative Arts", code: "CRA" },
      { name: "Health Habits", code: "HTH" },
      { name: "Social Norms", code: "SNM" },
    ],
    image: "/images/level-nursery.jpg",
  },
  primary: {
    key: "primary",
    label: "Primary",
    shortLabel: "Primary",
    group: "primary",
    grading: "primary",
    reportTemplate: "primary",
    description: "Primary 1–6 with continuous assessment, exams, four core domains and per-subject remarks.",
    classes: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"],
    subjects: [
      t("English Studies", "ENG"),
      t("Mathematics", "MTH"),
      t("Basic Science & Technology", "BST"),
      t("National Values Education", "NVE", "general", false),
      t("Pre-vocational Studies", "PVS", "general", false),
      t("Cultural & Creative Arts", "CCA", "general", false),
      t("French", "FRE", "general", false),
      t("Computer Studies", "CMP", "general", false),
      t("Physical & Health Education", "PHE", "general", false),
      t("Christian / Islamic Studies", "CRS", "general", false),
    ],
    image: "/images/level-primary.jpg",
  },
  jss: {
    key: "jss",
    label: "Junior Secondary",
    shortLabel: "JSS",
    group: "secondary",
    grading: "waec",
    reportTemplate: "secondary",
    description: "JSS1–3 with CA + exam scoring, WAEC-style grade bands and cumulative term averages.",
    classes: ["JSS 1", "JSS 2", "JSS 3"],
    subjects: [
      t("English Language", "ENG"),
      t("Mathematics", "MTH"),
      t("Basic Science", "BSC"),
      t("Basic Technology", "BTE", "general", false),
      t("Business Studies", "BUS", "general", false),
      t("Social Studies", "SOS", "general", false),
      t("Civic Education", "CIV", "general", false),
      t("Christian / Islamic Studies", "CRS", "general", false),
      t("French", "FRE", "general", false),
      t("Computer Studies", "CMP", "general", false),
      t("Agricultural Science", "AGR", "general", false),
      t("Home Economics", "HEC", "general", false),
      t("Cultural & Creative Arts", "CCA", "general", false),
      t("Physical & Health Education", "PHE", "general", false),
    ],
    image: "/images/level-jss.jpg",
  },
  sss: {
    key: "sss",
    label: "Senior Secondary",
    shortLabel: "SSS",
    group: "secondary",
    grading: "waec",
    reportTemplate: "secondary",
    description: "SS1–3 with Science, Arts and Commercial streams, WAEC/NECO grading and exam registration records.",
    classes: ["SS 1", "SS 2", "SS 3"],
    subjects: [
      t("English Language", "ENG", "general", true),
      t("Mathematics", "MTH", "general", true),
      t("Civic Education", "CIV", "general", false),
      t("Biology", "BIO", "science", false),
      t("Chemistry", "CHM", "science", false),
      t("Physics", "PHY", "science", false),
      t("Further Mathematics", "FMT", "science", false),
      t("Agricultural Science", "AGR", "science", false),
      t("Economics", "ECO", "commercial", false),
      t("Financial Accounting", "ACC", "commercial", false),
      t("Commerce", "COM", "commercial", false),
      t("Office Practice", "OFP", "commercial", false),
      t("Literature-in-English", "LIT", "arts", false),
      t("Government", "GOV", "arts", false),
      t("History", "HIS", "arts", false),
      t("Geography", "GEO", "arts", false),
      t("Christian / Islamic Studies", "CRS", "arts", false),
      t("Visual Arts", "VAR", "arts", false),
      t("Computer Studies", "CMP", "general", false),
    ],
    image: "/images/level-sss.jpg",
  },
};

export const LEVEL_LIST: LevelDef[] = LEVEL_KEYS.map((k) => LEVELS[k]);

export function isLevelKey(v: string): v is LevelKey {
  return (LEVEL_KEYS as readonly string[]).includes(v);
}

export function levelLabel(key: string): string {
  return isLevelKey(key) ? LEVELS[key].label : key;
}

export function gradingForLevel(key: string): GradingMode {
  return isLevelKey(key) ? LEVELS[key].grading : "waec";
}

export function levelGroup(key: string): LevelGroup {
  return isLevelKey(key) ? LEVELS[key].group : "secondary";
}

export const STREAMS = ["science", "arts", "commercial", "general"] as const;
export type Stream = (typeof STREAMS)[number];
export const STREAM_LABELS: Record<Stream, string> = {
  science: "Science",
  arts: "Arts",
  commercial: "Commercial",
  general: "General",
};

export const DEFAULT_WEIGHTS = { ca1: 20, ca2: 20, exam: 60 } as const;
export type Weights = { ca1: number; ca2: number; exam: number };

export interface GradeBand {
  min: number;
  max: number;
  grade: string;
  remark: string;
}

export const GRADE_BANDS: Record<Exclude<GradingMode, "developmental">, GradeBand[]> = {
  primary: [
    { min: 70, max: 100, grade: "A", remark: "Excellent" },
    { min: 60, max: 69, grade: "B", remark: "Very Good" },
    { min: 50, max: 59, grade: "C", remark: "Good" },
    { min: 40, max: 49, grade: "D", remark: "Pass" },
    { min: 0, max: 39, grade: "F", remark: "Fail" },
  ],
  waec: [
    { min: 75, max: 100, grade: "A1", remark: "Excellent" },
    { min: 70, max: 74, grade: "B2", remark: "Very Good" },
    { min: 65, max: 69, grade: "B3", remark: "Good" },
    { min: 60, max: 64, grade: "C4", remark: "Credit" },
    { min: 55, max: 59, grade: "C5", remark: "Credit" },
    { min: 50, max: 54, grade: "C6", remark: "Credit" },
    { min: 45, max: 49, grade: "D7", remark: "Pass" },
    { min: 40, max: 44, grade: "E8", remark: "Pass" },
    { min: 0, max: 39, grade: "F9", remark: "Fail" },
  ],
};

export const DEVELOPMENTAL_RATINGS = [
  { value: 4, label: "Exceeding", short: "E" },
  { value: 3, label: "Meeting", short: "M" },
  { value: 2, label: "Developing", short: "D" },
  { value: 1, label: "Beginning", short: "B" },
] as const;

export const AFFECTIVE_TRAITS = [
  "Punctuality",
  "Attendance",
  "Politeness",
  "Neatness",
  "Honesty",
  "Relationship with others",
  "Self-control",
  "Attentiveness",
  "Perseverance",
  "Handwriting",
];

export const PSYCHOMOTOR_SKILLS = [
  "Handling of tools",
  "Sports & games",
  "Drawing & painting",
  "Handwriting",
  "Musical skills",
  "Public speaking",
  "Dexterity",
  "Coordination",
];

export type ModuleKey =
  | "library"
  | "inventory"
  | "transport"
  | "hostel"
  | "health"
  | "discipline"
  | "cbt"
  | "payroll";

export const MODULES: { key: ModuleKey; label: string; description: string; defaultEnabled: boolean }[] = [
  { key: "cbt", label: "CBT & Quizzes", description: "Timed online exams with auto-grading", defaultEnabled: true },
  { key: "library", label: "Library", description: "Catalogue, borrowing and returns", defaultEnabled: true },
  { key: "inventory", label: "Inventory", description: "Assets, stock levels and locations", defaultEnabled: true },
  { key: "transport", label: "Transport", description: "Routes, vehicles and student pickup", defaultEnabled: true },
  { key: "hostel", label: "Hostel / Boarding", description: "Houses, rooms and bed allocations", defaultEnabled: true },
  { key: "health", label: "Health / Clinic", description: "Clinic visits and medical incidents", defaultEnabled: true },
  { key: "discipline", label: "Discipline", description: "Incident log and corrective actions", defaultEnabled: true },
  { key: "payroll", label: "Payroll basics", description: "Monthly staff payroll schedule", defaultEnabled: false },
];

export function isModuleKey(v: string): v is ModuleKey {
  return MODULES.some((m) => m.key === v);
}
