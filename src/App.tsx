import { useMemo, useState } from 'react';
import { Play, RotateCcw, RefreshCw } from 'lucide-react';
import {
  AlgorithmConfig,
  ExperimentSummary,
  runCohortExperiment,
} from './engine/algorithms';
import {
  ClinicalConstraints,
  DEFAULT_CONSTRAINTS,
  PatientProfile,
  generateSyntheticPatients,
} from './engine/medicineModel';
import {
  ComparisonMetricsCharts,
  ConvergenceChart,
  ParetoFrontChart,
} from './components/Charts';
import { PatientInspector } from './components/PatientInspector';
import { PatientsTable } from './components/PatientsTable';

const DEFAULT_CONFIG: AlgorithmConfig = {
  popSize: 48,
  generations: 80,
  detEfficacyWeight: 0.65,
  mogaMutationRate: 0.18,
  mogaCrossoverRate: 0.9,
  mogaSeed: 1024,
};

export default function App() {
  const [cohortSeed, setCohortSeed] = useState<number>(4208);
  const [patients, setPatients] = useState<PatientProfile[]>(() =>
    generateSyntheticPatients(15, 4208)
  );
  const [config, setConfig] = useState<AlgorithmConfig>(DEFAULT_CONFIG);
  const [constraints, setConstraints] =
    useState<ClinicalConstraints>(DEFAULT_CONSTRAINTS);

  const [experiment, setExperiment] = useState<ExperimentSummary>(() =>
    runCohortExperiment(
      generateSyntheticPatients(15, 4208),
      DEFAULT_CONFIG,
      DEFAULT_CONSTRAINTS
    )
  );

  const [selectedPatientId, setSelectedPatientId] = useState<string>('P-01');
  const [selectedParetoIndex, setSelectedParetoIndex] = useState<number>(0);

  const selectedRow = useMemo(() => {
    return (
      experiment.rows.find((r) => r.patient.id === selectedPatientId) ??
      experiment.rows[0]
    );
  }, [experiment.rows, selectedPatientId]);

  const syncKneeSelection = (
    summary: ExperimentSummary,
    patientId: string
  ) => {
    const row =
      summary.rows.find((r) => r.patient.id === patientId) ?? summary.rows[0];
    const kneeIdx = row.moga.paretoFront.indexOf(row.moga.kneeSolution);
    setSelectedParetoIndex(kneeIdx >= 0 ? kneeIdx : 0);
  };

  const handleRunExperiment = () => {
    const nextSummary = runCohortExperiment(patients, config, constraints);
    setExperiment(nextSummary);
    syncKneeSelection(nextSummary, selectedPatientId);
  };

  const handleRegenerateCohort = () => {
    const nextSeed = cohortSeed + 137;
    const nextPatients = generateSyntheticPatients(15, nextSeed);
    setCohortSeed(nextSeed);
    setPatients(nextPatients);
    const nextSummary = runCohortExperiment(nextPatients, config, constraints);
    setExperiment(nextSummary);
    setSelectedPatientId(nextPatients[0].id);
    syncKneeSelection(nextSummary, nextPatients[0].id);
  };

  const handleResetDefaults = () => {
    const basePatients = generateSyntheticPatients(15, 4208);
    setCohortSeed(4208);
    setPatients(basePatients);
    setConfig(DEFAULT_CONFIG);
    setConstraints(DEFAULT_CONSTRAINTS);
    const nextSummary = runCohortExperiment(
      basePatients,
      DEFAULT_CONFIG,
      DEFAULT_CONSTRAINTS
    );
    setExperiment(nextSummary);
    setSelectedPatientId('P-01');
    syncKneeSelection(nextSummary, 'P-01');
  };

  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    syncKneeSelection(experiment, patientId);
  };

  const { aggregate } = experiment;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Персоналізована терапія
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Огляд
            </a>
            <a
              href="#charts"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Графіки
            </a>
            <a
              href="#inspector"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Пацієнт
            </a>
            <a
              href="#table"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Таблиця
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleRunExperiment}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Запустити експеримент
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1440px] w-full mx-auto px-6 py-6 flex flex-col lg:flex-row gap-6 flex-1">
        <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Параметри алгоритмів
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Налаштування популяції та операторів пошуку
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="popSize" className="text-slate-700 font-medium">
                    Розмір популяції
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {config.popSize}
                  </span>
                </div>
                <input
                  id="popSize"
                  type="range"
                  min={20}
                  max={100}
                  step={4}
                  value={config.popSize}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      popSize: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="generations" className="text-slate-700 font-medium">
                    Кількість поколінь
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {config.generations}
                  </span>
                </div>
                <input
                  id="generations"
                  type="range"
                  min={20}
                  max={160}
                  step={10}
                  value={config.generations}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      generations: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="detWeight" className="text-slate-700 font-medium">
                    Вага ефекту (DetGA)
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {config.detEfficacyWeight.toFixed(2)}
                  </span>
                </div>
                <input
                  id="detWeight"
                  type="range"
                  min={0.3}
                  max={0.9}
                  step={0.05}
                  value={config.detEfficacyWeight}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      detEfficacyWeight: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="mogaMutation" className="text-slate-700 font-medium">
                    Ймовірність мутації (MOGA)
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {config.mogaMutationRate.toFixed(2)}
                  </span>
                </div>
                <input
                  id="mogaMutation"
                  type="range"
                  min={0.05}
                  max={0.45}
                  step={0.01}
                  value={config.mogaMutationRate}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      mogaMutationRate: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-xs font-semibold text-slate-900">
                Клінічні обмеження
              </h3>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="maxToxicity" className="text-slate-700 font-medium">
                    Макс. сумарний ризик
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {constraints.maxToxicity.toFixed(2)}
                  </span>
                </div>
                <input
                  id="maxToxicity"
                  type="range"
                  min={0.15}
                  max={0.45}
                  step={0.01}
                  value={constraints.maxToxicity}
                  onChange={(e) =>
                    setConstraints((prev) => ({
                      ...prev,
                      maxToxicity: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-rose-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="maxBudget" className="text-slate-700 font-medium">
                    Бюджет курсів (у.о.)
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {constraints.maxBudget}
                  </span>
                </div>
                <input
                  id="maxBudget"
                  type="range"
                  min={1200}
                  max={2800}
                  step={50}
                  value={constraints.maxBudget}
                  onChange={(e) =>
                    setConstraints((prev) => ({
                      ...prev,
                      maxBudget: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="patientSelect"
                  className="text-xs font-semibold text-slate-900"
                >
                  Когорта пацієнтів (15 профілів)
                </label>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  seed {cohortSeed}
                </span>
              </div>

              <select
                id="patientSelect"
                value={selectedPatientId}
                onChange={(e) => handleSelectPatient(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · [{p.biomarkers.map((b) => b.toFixed(2)).join(', ')}]
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRegenerateCohort}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Нові профілі
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Скинути
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunExperiment}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Перерахувати серію (15 прогонів)
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 space-y-6">
          <section id="overview" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
                  Оптимізація лікувальних схем у персоналізованій медицині
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Порівняння детермінованого та багатокритеріального (NSGA-II) генетичних алгоритмів на 15 профілях пацієнтів з 5 біомаркерами
                </p>
              </div>
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                Загальний час серії: {experiment.totalRuntimeMs.toFixed(1)} мс
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs font-medium text-slate-500">
                  Середній лікувальний ефект
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                  <div>
                    <span className="text-xl font-bold text-teal-700">
                      {aggregate.detMeanEfficacy.toFixed(1)}%
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      DetGA (±{aggregate.detStdEfficacy.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-bold text-blue-700">
                      {aggregate.mogaMeanEfficacy.toFixed(1)}%
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      MOGA (±{aggregate.mogaStdEfficacy.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs font-medium text-slate-500">
                  Середній ризик побічних дій
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                  <div>
                    <span className="text-xl font-bold text-teal-700">
                      {aggregate.detMeanRisk.toFixed(3)}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      DetGA (±{aggregate.detStdRisk.toFixed(3)})
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-bold text-blue-700">
                      {aggregate.mogaMeanRisk.toFixed(3)}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      MOGA (±{aggregate.mogaStdRisk.toFixed(3)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs font-medium text-slate-500">
                  Середня швидкість пошуку
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                  <div>
                    <span className="text-xl font-bold text-teal-700">
                      {aggregate.detMeanTimeMs.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-500 ml-1">мс</span>
                    <span className="block text-[11px] text-slate-500">
                      DetGA на 1 пацієнта
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-bold text-blue-700">
                      {aggregate.mogaMeanTimeMs.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-500 ml-1">мс</span>
                    <span className="block text-[11px] text-slate-500">
                      MOGA на 1 пацієнта
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs font-medium text-slate-500">
                  Дотримання обмежень і Парето
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                  <div>
                    <span className="text-xl font-bold text-slate-900">
                      {aggregate.mogaFeasibleRate.toFixed(0)}%
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Допустимих схем
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-bold text-blue-700">
                      {aggregate.meanParetoCount.toFixed(1)}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Рішень у фронті Парето
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="charts" className="space-y-4">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ParetoFrontChart
                row={selectedRow}
                constraints={constraints}
                selectedParetoIndex={selectedParetoIndex}
                onSelectPareto={setSelectedParetoIndex}
              />
              <ConvergenceChart
                aggregate={aggregate}
                selectedRow={selectedRow}
              />
            </div>

            <ComparisonMetricsCharts
              aggregate={aggregate}
              constraints={constraints}
            />
          </section>

          <section id="inspector">
            <PatientInspector
              row={selectedRow}
              constraints={constraints}
              selectedParetoIndex={selectedParetoIndex}
            />
          </section>

          <section id="table">
            <PatientsTable
              rows={experiment.rows}
              selectedPatientId={selectedRow.patient.id}
              onSelectPatient={handleSelectPatient}
            />
          </section>
        </main>
      </div>
    </div>
  );
}
