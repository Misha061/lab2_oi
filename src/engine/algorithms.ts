import {
  ClinicalConstraints,
  PatientProfile,
  RegimenEvaluation,
  evaluateRegimen,
} from './medicineModel';

export interface AlgorithmConfig {
  popSize: number;
  generations: number;
  detEfficacyWeight: number;
  mogaMutationRate: number;
  mogaCrossoverRate: number;
  mogaSeed: number;
}

export interface DeterministicRunResult {
  patientId: string;
  best: RegimenEvaluation;
  runtimeMs: number;
  efficacyHistory: number[];
  riskHistory: number[];
  fitnessHistory: number[];
}

export interface ParetoSolution {
  eval: RegimenEvaluation;
  rank: number;
  crowdingDistance: number;
}

export interface MultiObjectiveRunResult {
  patientId: string;
  paretoFront: ParetoSolution[];
  dominatedSample: ParetoSolution[];
  kneeSolution: ParetoSolution;
  bestEfficacySolution: ParetoSolution;
  lowestRiskSolution: ParetoSolution;
  runtimeMs: number;
  efficacyHistory: number[];
  riskHistory: number[];
  paretoSizeHistory: number[];
}

export interface PatientComparisonRow {
  patient: PatientProfile;
  det: DeterministicRunResult;
  moga: MultiObjectiveRunResult;
  detEfficiency: number;
  mogaEfficiency: number;
}

export interface AggregateMetrics {
  detMeanEfficacy: number;
  detStdEfficacy: number;
  mogaMeanEfficacy: number;
  mogaStdEfficacy: number;
  detMeanRisk: number;
  detStdRisk: number;
  mogaMeanRisk: number;
  mogaStdRisk: number;
  detMeanTimeMs: number;
  detStdTimeMs: number;
  mogaMeanTimeMs: number;
  mogaStdTimeMs: number;
  detMeanEfficiency: number;
  detStdEfficiency: number;
  mogaMeanEfficiency: number;
  mogaStdEfficiency: number;
  detFeasibleRate: number;
  mogaFeasibleRate: number;
  meanParetoCount: number;
  detMeanEfficacyCurve: number[];
  mogaMeanEfficacyCurve: number[];
  detMeanRiskCurve: number[];
  mogaMeanRiskCurve: number[];
}

export interface ExperimentSummary {
  rows: PatientComparisonRow[];
  aggregate: AggregateMetrics;
  totalRuntimeMs: number;
}

const HALTON_PRIMES = [2, 3, 5, 7, 11];

function halton(index: number, base: number): number {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function scoreDeterministic(
  ev: RegimenEvaluation,
  efficacyWeight: number,
  constraints: ClinicalConstraints
): number {
  const riskWeight = 1 - efficacyWeight;
  const normalizedRisk = ev.risk / Math.max(0.05, constraints.maxToxicity);
  const rawScore = efficacyWeight * ev.efficacy - riskWeight * 0.65 * normalizedRisk;
  if (ev.isFeasible) {
    return rawScore;
  }
  return rawScore - 2.5 * ev.totalViolation - 0.5;
}

export function runDeterministicGA(
  patient: PatientProfile,
  config: AlgorithmConfig,
  constraints: ClinicalConstraints
): DeterministicRunResult {
  const start = performance.now();
  const popSize = Math.max(12, config.popSize);
  const generations = Math.max(10, config.generations);
  const dims = 5;

  let population: [number, number, number, number, number][] = [];
  for (let i = 0; i < popSize; i++) {
    const idx = i + 1;
    population.push([
      halton(idx, HALTON_PRIMES[0]),
      halton(idx, HALTON_PRIMES[1]),
      halton(idx, HALTON_PRIMES[2]),
      halton(idx, HALTON_PRIMES[3]),
      halton(idx, HALTON_PRIMES[4]),
    ]);
  }

  const efficacyHistory: number[] = [];
  const riskHistory: number[] = [];
  const fitnessHistory: number[] = [];

  const goldenAlpha = 0.61803398875;
  let globalBestEval = evaluateRegimen(population[0], patient, constraints);
  let globalBestScore = scoreDeterministic(globalBestEval, config.detEfficacyWeight, constraints);

  for (let gen = 0; gen < generations; gen++) {
    const evaluated = population.map((genes) => {
      const ev = evaluateRegimen(genes, patient, constraints);
      const fit = scoreDeterministic(ev, config.detEfficacyWeight, constraints);
      return { ev, fit };
    });

    evaluated.sort((a, b) => b.fit - a.fit);

    if (evaluated[0].fit > globalBestScore) {
      globalBestScore = evaluated[0].fit;
      globalBestEval = evaluated[0].ev;
    }

    efficacyHistory.push(globalBestEval.efficacy * 100);
    riskHistory.push(globalBestEval.risk);
    fitnessHistory.push(globalBestScore);

    const eliteCount = Math.max(2, Math.floor(popSize * 0.15));
    const nextPop: [number, number, number, number, number][] = [];

    for (let e = 0; e < eliteCount; e++) {
      nextPop.push([...evaluated[e].ev.genes]);
    }

    const stepScale = 0.14 * Math.pow(1 - gen / generations, 1.35) + 0.008;
    const poolSize = Math.max(4, Math.floor(popSize * 0.5));
    let pairCursor = 0;

    while (nextPop.length < popSize) {
      const p1Idx = pairCursor % poolSize;
      const p2Idx = (p1Idx + 1 + Math.floor(pairCursor / poolSize)) % poolSize;
      const p1 = evaluated[p1Idx].ev.genes;
      const p2 = evaluated[p2Idx].ev.genes;

      const alpha = pairCursor % 2 === 0 ? goldenAlpha : 1 - goldenAlpha;
      const child: [number, number, number, number, number] = [0, 0, 0, 0, 0];

      for (let d = 0; d < dims; d++) {
        const blended = alpha * p1[d] + (1 - alpha) * p2[d];
        const cycle = ((gen * 7 + pairCursor * 3 + d * 5) % 5) - 2;
        const delta = (cycle / 2) * stepScale;
        child[d] = clamp01(blended + delta);
      }

      nextPop.push(child);
      pairCursor++;
    }

    population = nextPop;
  }

  const runtimeMs = Math.max(0.05, performance.now() - start);
  return {
    patientId: patient.id,
    best: globalBestEval,
    runtimeMs,
    efficacyHistory,
    riskHistory,
    fitnessHistory,
  };
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dominates(a: RegimenEvaluation, b: RegimenEvaluation): boolean {
  if (a.isFeasible && !b.isFeasible) return true;
  if (!a.isFeasible && b.isFeasible) return false;
  if (!a.isFeasible && !b.isFeasible) {
    return a.totalViolation < b.totalViolation;
  }
  const notWorse = a.efficacy >= b.efficacy && a.risk <= b.risk;
  const strictlyBetter = a.efficacy > b.efficacy || a.risk < b.risk;
  return notWorse && strictlyBetter;
}

interface InternalIndividual {
  eval: RegimenEvaluation;
  rank: number;
  crowdingDistance: number;
}

function fastNonDominatedSort(pop: InternalIndividual[]): InternalIndividual[][] {
  const n = pop.length;
  const dominatedSets: number[][] = Array.from({ length: n }, () => []);
  const dominationCounts: number[] = new Array(n).fill(0);
  const fronts: InternalIndividual[][] = [[]];

  for (let p = 0; p < n; p++) {
    for (let q = 0; q < n; q++) {
      if (p === q) continue;
      if (dominates(pop[p].eval, pop[q].eval)) {
        dominatedSets[p].push(q);
      } else if (dominates(pop[q].eval, pop[p].eval)) {
        dominationCounts[p]++;
      }
    }
    if (dominationCounts[p] === 0) {
      pop[p].rank = 0;
      fronts[0].push(pop[p]);
    }
  }

  let i = 0;
  while (fronts[i] && fronts[i].length > 0) {
    const nextFront: InternalIndividual[] = [];
    for (const pInd of fronts[i]) {
      const pIdx = pop.indexOf(pInd);
      for (const qIdx of dominatedSets[pIdx]) {
        dominationCounts[qIdx]--;
        if (dominationCounts[qIdx] === 0) {
          pop[qIdx].rank = i + 1;
          nextFront.push(pop[qIdx]);
        }
      }
    }
    i++;
    if (nextFront.length > 0) {
      fronts.push(nextFront);
    }
  }

  return fronts;
}

function assignCrowdingDistance(front: InternalIndividual[]): void {
  const len = front.length;
  if (len === 0) return;
  for (const ind of front) {
    ind.crowdingDistance = 0;
  }
  if (len <= 2) {
    for (const ind of front) {
      ind.crowdingDistance = Infinity;
    }
    return;
  }

  const byEfficacy = [...front].sort((a, b) => a.eval.efficacy - b.eval.efficacy);
  byEfficacy[0].crowdingDistance = Infinity;
  byEfficacy[len - 1].crowdingDistance = Infinity;
  const effRange =
    byEfficacy[len - 1].eval.efficacy - byEfficacy[0].eval.efficacy || 1e-9;
  for (let i = 1; i < len - 1; i++) {
    if (Number.isFinite(byEfficacy[i].crowdingDistance)) {
      byEfficacy[i].crowdingDistance +=
        (byEfficacy[i + 1].eval.efficacy - byEfficacy[i - 1].eval.efficacy) / effRange;
    }
  }

  const byRisk = [...front].sort((a, b) => a.eval.risk - b.eval.risk);
  byRisk[0].crowdingDistance = Infinity;
  byRisk[len - 1].crowdingDistance = Infinity;
  const riskRange = byRisk[len - 1].eval.risk - byRisk[0].eval.risk || 1e-9;
  for (let i = 1; i < len - 1; i++) {
    if (Number.isFinite(byRisk[i].crowdingDistance)) {
      byRisk[i].crowdingDistance +=
        (byRisk[i + 1].eval.risk - byRisk[i - 1].eval.risk) / riskRange;
    }
  }
}

function binaryTournament(pop: InternalIndividual[], rng: () => number): InternalIndividual {
  const i = Math.floor(rng() * pop.length);
  const j = Math.floor(rng() * pop.length);
  const a = pop[i];
  const b = pop[j];
  if (a.rank < b.rank) return a;
  if (b.rank < a.rank) return b;
  return a.crowdingDistance >= b.crowdingDistance ? a : b;
}

function sbxCrossover(
  p1: [number, number, number, number, number],
  p2: [number, number, number, number, number],
  crossoverRate: number,
  rng: () => number
): [[number, number, number, number, number], [number, number, number, number, number]] {
  const c1: [number, number, number, number, number] = [...p1];
  const c2: [number, number, number, number, number] = [...p2];
  if (rng() > crossoverRate) return [c1, c2];

  const eta = 12;
  for (let d = 0; d < 5; d++) {
    if (rng() <= 0.5 && Math.abs(p1[d] - p2[d]) > 1e-9) {
      const y1 = Math.min(p1[d], p2[d]);
      const y2 = Math.max(p1[d], p2[d]);
      const u = rng();
      const beta =
        u <= 0.5
          ? Math.pow(2 * u, 1 / (eta + 1))
          : Math.pow(1 / (2 * (1 - u)), 1 / (eta + 1));
      c1[d] = clamp01(0.5 * (y1 + y2 - beta * (y2 - y1)));
      c2[d] = clamp01(0.5 * (y1 + y2 + beta * (y2 - y1)));
    }
  }
  return [c1, c2];
}

function polynomialMutate(
  genes: [number, number, number, number, number],
  mutationRate: number,
  rng: () => number
): [number, number, number, number, number] {
  const etaM = 16;
  const out: [number, number, number, number, number] = [...genes];
  for (let d = 0; d < 5; d++) {
    if (rng() < mutationRate) {
      const u = rng();
      const delta =
        u < 0.5
          ? Math.pow(2 * u, 1 / (etaM + 1)) - 1
          : 1 - Math.pow(2 * (1 - u), 1 / (etaM + 1));
      out[d] = clamp01(out[d] + delta * 0.45);
    }
  }
  return out;
}

function selectKneeSolution(front: ParetoSolution[]): ParetoSolution {
  if (front.length === 1) return front[0];
  const feasible = front.filter((s) => s.eval.isFeasible);
  const pool = feasible.length > 0 ? feasible : front;

  const minEff = Math.min(...pool.map((s) => s.eval.efficacy));
  const maxEff = Math.max(...pool.map((s) => s.eval.efficacy));
  const minRisk = Math.min(...pool.map((s) => s.eval.risk));
  const maxRisk = Math.max(...pool.map((s) => s.eval.risk));

  const effSpan = maxEff - minEff || 1e-9;
  const riskSpan = maxRisk - minRisk || 1e-9;

  let best = pool[0];
  let bestDist = Infinity;

  for (const s of pool) {
    const normEffGap = (maxEff - s.eval.efficacy) / effSpan;
    const normRiskGap = (s.eval.risk - minRisk) / riskSpan;
    const dist = Math.sqrt(normEffGap * normEffGap + normRiskGap * normRiskGap);
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  }
  return best;
}

export function runMultiObjectiveGA(
  patient: PatientProfile,
  config: AlgorithmConfig,
  constraints: ClinicalConstraints
): MultiObjectiveRunResult {
  const start = performance.now();
  const rng = createRng(config.mogaSeed + patient.index * 97);
  const popSize = Math.max(16, config.popSize);
  const generations = Math.max(10, config.generations);

  let population: InternalIndividual[] = [];
  for (let i = 0; i < popSize; i++) {
    const genes: [number, number, number, number, number] = [
      rng(),
      rng(),
      rng(),
      rng(),
      rng(),
    ];
    population.push({
      eval: evaluateRegimen(genes, patient, constraints),
      rank: 0,
      crowdingDistance: 0,
    });
  }

  let fronts = fastNonDominatedSort(population);
  for (const f of fronts) assignCrowdingDistance(f);

  const efficacyHistory: number[] = [];
  const riskHistory: number[] = [];
  const paretoSizeHistory: number[] = [];

  for (let gen = 0; gen < generations; gen++) {
    const offspring: InternalIndividual[] = [];
    while (offspring.length < popSize) {
      const p1 = binaryTournament(population, rng);
      const p2 = binaryTournament(population, rng);
      const [c1Genes, c2Genes] = sbxCrossover(
        p1.eval.genes,
        p2.eval.genes,
        config.mogaCrossoverRate,
        rng
      );
      const m1 = polynomialMutate(c1Genes, config.mogaMutationRate, rng);
      const m2 = polynomialMutate(c2Genes, config.mogaMutationRate, rng);
      offspring.push({
        eval: evaluateRegimen(m1, patient, constraints),
        rank: 0,
        crowdingDistance: 0,
      });
      if (offspring.length < popSize) {
        offspring.push({
          eval: evaluateRegimen(m2, patient, constraints),
          rank: 0,
          crowdingDistance: 0,
        });
      }
    }

    const combined = [...population, ...offspring];
    fronts = fastNonDominatedSort(combined);

    const nextPop: InternalIndividual[] = [];
    for (const f of fronts) {
      assignCrowdingDistance(f);
      if (nextPop.length + f.length <= popSize) {
        nextPop.push(...f);
      } else {
        const sorted = [...f].sort((a, b) => b.crowdingDistance - a.crowdingDistance);
        nextPop.push(...sorted.slice(0, popSize - nextPop.length));
        break;
      }
    }
    population = nextPop;
    fronts = fastNonDominatedSort(population);
    for (const f of fronts) assignCrowdingDistance(f);

    const front0 = fronts[0] ?? population;
    const feasibleFront = front0.filter((ind) => ind.eval.isFeasible);
    const activePool = feasibleFront.length > 0 ? feasibleFront : front0;

    const kneeThisGen = selectKneeSolution(
      activePool.map((ind) => ({
        eval: ind.eval,
        rank: ind.rank,
        crowdingDistance: ind.crowdingDistance,
      }))
    );

    efficacyHistory.push(kneeThisGen.eval.efficacy * 100);
    riskHistory.push(kneeThisGen.eval.risk);
    paretoSizeHistory.push(feasibleFront.length);
  }

  const finalFront0 = (fronts[0] ?? population)
    .map((ind) => ({
      eval: ind.eval,
      rank: ind.rank,
      crowdingDistance: ind.crowdingDistance,
    }))
    .sort((a, b) => a.eval.risk - b.eval.risk);

  const uniquePareto: ParetoSolution[] = [];
  for (const sol of finalFront0) {
    const duplicate = uniquePareto.some(
      (u) =>
        Math.abs(u.eval.efficacy - sol.eval.efficacy) < 0.0015 &&
        Math.abs(u.eval.risk - sol.eval.risk) < 0.001
    );
    if (!duplicate) {
      uniquePareto.push(sol);
    }
  }

  const dominatedSample = population
    .filter((ind) => ind.rank > 0)
    .slice(0, 28)
    .map((ind) => ({
      eval: ind.eval,
      rank: ind.rank,
      crowdingDistance: ind.crowdingDistance,
    }));

  const kneeSolution = selectKneeSolution(uniquePareto);
  const feasiblePareto = uniquePareto.filter((s) => s.eval.isFeasible);
  const poolForExtrema = feasiblePareto.length > 0 ? feasiblePareto : uniquePareto;

  const bestEfficacySolution = [...poolForExtrema].sort(
    (a, b) => b.eval.efficacy - a.eval.efficacy
  )[0];
  const lowestRiskSolution = [...poolForExtrema].sort(
    (a, b) => a.eval.risk - b.eval.risk
  )[0];

  const runtimeMs = Math.max(0.05, performance.now() - start);

  return {
    patientId: patient.id,
    paretoFront: uniquePareto,
    dominatedSample,
    kneeSolution,
    bestEfficacySolution,
    lowestRiskSolution,
    runtimeMs,
    efficacyHistory,
    riskHistory,
    paretoSizeHistory,
  };
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length <= 1) return 0;
  const m = mean(values);
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function computeEfficiency(ev: RegimenEvaluation, runtimeMs: number): number {
  const timeSec = Math.max(0.0005, runtimeMs / 1000);
  const penalty = ev.isFeasible ? 1 : Math.max(0.1, 1 / (1 + 4 * ev.totalViolation));
  const quality = (ev.efficacy * penalty) / (ev.risk + 0.02);
  return quality / timeSec;
}

export function runCohortExperiment(
  patients: PatientProfile[],
  config: AlgorithmConfig,
  constraints: ClinicalConstraints
): ExperimentSummary {
  const totalStart = performance.now();
  const rows: PatientComparisonRow[] = patients.map((patient) => {
    const det = runDeterministicGA(patient, config, constraints);
    const moga = runMultiObjectiveGA(patient, config, constraints);
    return {
      patient,
      det,
      moga,
      detEfficiency: computeEfficiency(det.best, det.runtimeMs),
      mogaEfficiency: computeEfficiency(moga.kneeSolution.eval, moga.runtimeMs),
    };
  });

  const detEffs = rows.map((r) => r.det.best.efficacy * 100);
  const mogaEffs = rows.map((r) => r.moga.kneeSolution.eval.efficacy * 100);
  const detRisks = rows.map((r) => r.det.best.risk);
  const mogaRisks = rows.map((r) => r.moga.kneeSolution.eval.risk);
  const detTimes = rows.map((r) => r.det.runtimeMs);
  const mogaTimes = rows.map((r) => r.moga.runtimeMs);
  const detEffRates = rows.map((r) => r.detEfficiency);
  const mogaEffRates = rows.map((r) => r.mogaEfficiency);

  const gens = config.generations;
  const detMeanEfficacyCurve: number[] = [];
  const mogaMeanEfficacyCurve: number[] = [];
  const detMeanRiskCurve: number[] = [];
  const mogaMeanRiskCurve: number[] = [];

  for (let g = 0; g < gens; g++) {
    detMeanEfficacyCurve.push(mean(rows.map((r) => r.det.efficacyHistory[g] ?? 0)));
    mogaMeanEfficacyCurve.push(mean(rows.map((r) => r.moga.efficacyHistory[g] ?? 0)));
    detMeanRiskCurve.push(mean(rows.map((r) => r.det.riskHistory[g] ?? 0)));
    mogaMeanRiskCurve.push(mean(rows.map((r) => r.moga.riskHistory[g] ?? 0)));
  }

  const aggregate: AggregateMetrics = {
    detMeanEfficacy: mean(detEffs),
    detStdEfficacy: stdDev(detEffs),
    mogaMeanEfficacy: mean(mogaEffs),
    mogaStdEfficacy: stdDev(mogaEffs),
    detMeanRisk: mean(detRisks),
    detStdRisk: stdDev(detRisks),
    mogaMeanRisk: mean(mogaRisks),
    mogaStdRisk: stdDev(mogaRisks),
    detMeanTimeMs: mean(detTimes),
    detStdTimeMs: stdDev(detTimes),
    mogaMeanTimeMs: mean(mogaTimes),
    mogaStdTimeMs: stdDev(mogaTimes),
    detMeanEfficiency: mean(detEffRates),
    detStdEfficiency: stdDev(detEffRates),
    mogaMeanEfficiency: mean(mogaEffRates),
    mogaStdEfficiency: stdDev(mogaEffRates),
    detFeasibleRate:
      (rows.filter((r) => r.det.best.isFeasible).length / Math.max(1, rows.length)) * 100,
    mogaFeasibleRate:
      (rows.filter((r) => r.moga.kneeSolution.eval.isFeasible).length /
        Math.max(1, rows.length)) *
      100,
    meanParetoCount: mean(rows.map((r) => r.moga.paretoFront.length)),
    detMeanEfficacyCurve,
    mogaMeanEfficacyCurve,
    detMeanRiskCurve,
    mogaMeanRiskCurve,
  };

  return {
    rows,
    aggregate,
    totalRuntimeMs: performance.now() - totalStart,
  };
}
