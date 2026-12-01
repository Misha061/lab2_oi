export interface TreatmentOption {
  id: number;
  name: string;
  shortName: string;
  baseEfficacy: number;
  baseRisk: number;
  unitCost: number;
}

export interface PatientProfile {
  id: string;
  index: number;
  label: string;
  biomarkers: [number, number, number, number, number];
}

export interface ClinicalConstraints {
  maxToxicity: number;
  maxBudget: number;
}

export interface RegimenEvaluation {
  genes: [number, number, number, number, number];
  efficacy: number;
  risk: number;
  cost: number;
  optionEfficacies: [number, number, number];
  optionRisks: [number, number, number];
  riskViolation: number;
  costViolation: number;
  totalViolation: number;
  isFeasible: boolean;
}

export const BIOMARKER_NAMES = [
  'Імунна реактивність',
  'Метаболічна активність',
  'Експресія мішеней',
  'Печінковий кліренс',
  'Ниркова толерантність',
] as const;

export const TREATMENT_OPTIONS: readonly TreatmentOption[] = [
  {
    id: 1,
    name: 'Таргетна імунотерапія',
    shortName: 'Опція 1',
    baseEfficacy: 0.6,
    baseRisk: 0.1,
    unitCost: 950,
  },
  {
    id: 2,
    name: 'Метаболічна підтримка',
    shortName: 'Опція 2',
    baseEfficacy: 0.4,
    baseRisk: 0.05,
    unitCost: 550,
  },
  {
    id: 3,
    name: 'Інтенсивна комбінована терапія',
    shortName: 'Опція 3',
    baseEfficacy: 0.7,
    baseRisk: 0.2,
    unitCost: 1200,
  },
];

export const DEFAULT_CONSTRAINTS: ClinicalConstraints = {
  maxToxicity: 0.3,
  maxBudget: 2000,
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSyntheticPatients(count = 15, seed = 4208): PatientProfile[] {
  const rng = mulberry32(seed);
  const patients: PatientProfile[] = [];

  for (let i = 0; i < count; i++) {
    const num = String(i + 1).padStart(2, '0');
    const b1 = Number((0.12 + rng() * 0.82).toFixed(3));
    const b2 = Number((0.1 + rng() * 0.84).toFixed(3));
    const b3 = Number((0.15 + rng() * 0.8).toFixed(3));
    const b4 = Number((0.14 + rng() * 0.82).toFixed(3));
    const b5 = Number((0.15 + rng() * 0.8).toFixed(3));

    patients.push({
      id: `P-${num}`,
      index: i + 1,
      label: `Пацієнт ${num}`,
      biomarkers: [b1, b2, b3, b4, b5],
    });
  }

  return patients;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function evaluateRegimen(
  genes: [number, number, number, number, number],
  patient: PatientProfile,
  constraints: ClinicalConstraints = DEFAULT_CONSTRAINTS
): RegimenEvaluation {
  const d1 = clamp(genes[0], 0, 1);
  const d2 = clamp(genes[1], 0, 1);
  const d3 = clamp(genes[2], 0, 1);
  const kSchedule = clamp(genes[3], 0, 1);
  const kProtect = clamp(genes[4], 0, 1);

  const [b1, b2, b3, b4, b5] = patient.biomarkers;

  const sens1 = 0.8 + 0.32 * b1 + 0.16 * b3 - 0.08 * (1 - b4);
  const sens2 = 0.84 + 0.28 * b2 + 0.12 * b5 - 0.06 * b1;
  const sens3 = 0.78 + 0.26 * b3 + 0.2 * b1 - 0.08 * (1 - b5);

  const curveNorm = 1 - Math.exp(-2.4);
  const resp1 = (1 - Math.exp(-2.4 * d1)) / curveNorm;
  const resp2 = (1 - Math.exp(-2.4 * d2)) / curveNorm;
  const resp3 = (1 - Math.exp(-2.4 * d3)) / curveNorm;

  const chronoPhase = 1 + 0.045 * Math.cos(Math.PI * (kSchedule - b2));

  const e1 = clamp(TREATMENT_OPTIONS[0].baseEfficacy * sens1 * resp1 * chronoPhase, 0, 0.92);
  const e2 = clamp(TREATMENT_OPTIONS[1].baseEfficacy * sens2 * resp2, 0, 0.92);
  const e3 = clamp(TREATMENT_OPTIONS[2].baseEfficacy * sens3 * resp3 * chronoPhase, 0, 0.92);

  const blissEfficacy = 1 - (1 - e1) * (1 - e2) * (1 - e3);
  const synergy =
    0.045 * Math.sqrt(d1 * d2) * (0.5 + 0.5 * b2) +
    0.035 * Math.sqrt(d2 * d3) * (0.5 + 0.5 * b3);
  const protectionBuffer = 0.022 * kProtect;

  const efficacy = clamp(blissEfficacy + synergy - protectionBuffer, 0, 0.985);

  const vuln1 = 0.85 + 0.28 * (1 - b4) + 0.08 * (1 - b1);
  const vuln2 = 0.88 + 0.22 * (1 - b5);
  const vuln3 = 0.82 + 0.24 * (1 - b4) + 0.18 * (1 - b5);

  const risk1 = TREATMENT_OPTIONS[0].baseRisk * vuln1 * (0.75 * d1 + 0.25 * d1 * d1);
  const risk2 = TREATMENT_OPTIONS[1].baseRisk * vuln2 * (0.75 * d2 + 0.25 * d2 * d2);
  const risk3 = TREATMENT_OPTIONS[2].baseRisk * vuln3 * (0.75 * d3 + 0.25 * d3 * d3);

  const crossToxicity =
    0.032 * d1 * d3 * (1 - 0.35 * Math.exp(-8 * Math.pow(kSchedule - (0.3 + 0.4 * b2), 2)));
  const protectFactor = 1 - 0.18 * kProtect;

  const risk = Math.max(0, (risk1 + risk2 + risk3 + crossToxicity) * protectFactor);

  const cost =
    TREATMENT_OPTIONS[0].unitCost * d1 +
    TREATMENT_OPTIONS[1].unitCost * d2 +
    TREATMENT_OPTIONS[2].unitCost * d3 +
    180 * kProtect;

  const riskViolation = Math.max(0, risk - constraints.maxToxicity);
  const costViolation = Math.max(0, cost - constraints.maxBudget);
  const totalViolation =
    riskViolation / constraints.maxToxicity + costViolation / constraints.maxBudget;

  return {
    genes: [d1, d2, d3, kSchedule, kProtect],
    efficacy,
    risk,
    cost,
    optionEfficacies: [e1, e2, e3],
    optionRisks: [risk1 * protectFactor, risk2 * protectFactor, risk3 * protectFactor],
    riskViolation,
    costViolation,
    totalViolation,
    isFeasible: riskViolation <= 1e-9 && costViolation <= 1e-6,
  };
}
