import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { PatientComparisonRow, ParetoSolution } from '../engine/algorithms';
import {
  BIOMARKER_NAMES,
  ClinicalConstraints,
  TREATMENT_OPTIONS,
} from '../engine/medicineModel';

interface PatientInspectorProps {
  row: PatientComparisonRow;
  constraints: ClinicalConstraints;
  selectedParetoIndex: number;
}

export const PatientInspector: React.FC<PatientInspectorProps> = ({
  row,
  constraints,
  selectedParetoIndex,
}) => {
  const { patient, det, moga } = row;
  const activePareto: ParetoSolution =
    moga.paretoFront[selectedParetoIndex] ?? moga.kneeSolution;

  const renderRegimenColumn = (
    title: string,
    accentClass: string,
    ev: typeof det.best,
    runtimeMs: number,
    subtitle: string
  ) => (
    <div className="border border-slate-200 rounded-md p-4 bg-slate-50/60">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h4 className={`text-sm font-semibold ${accentClass}`}>{title}</h4>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium ${
            ev.isFeasible ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {ev.isFeasible ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Допустима
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              Перевищення
            </>
          )}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3 pb-3 border-b border-slate-200">
        <div>
          <div className="text-[11px] text-slate-500">Лік. ефект</div>
          <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums">
            {(ev.efficacy * 100).toFixed(2)}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Побічні дії</div>
          <div
            className={`text-lg font-mono font-semibold tabular-nums ${
              ev.risk <= constraints.maxToxicity ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {ev.risk.toFixed(4)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Вартість</div>
          <div
            className={`text-lg font-mono font-semibold tabular-nums ${
              ev.cost <= constraints.maxBudget ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {ev.cost.toFixed(0)} <span className="text-xs font-normal text-slate-500">у.о.</span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {TREATMENT_OPTIONS.map((opt, idx) => {
          const dose = ev.genes[idx];
          return (
            <div key={opt.id}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 font-medium">
                  {opt.shortName}: {opt.name}
                </span>
                <span className="font-mono text-slate-900 tabular-nums">
                  {(dose * 100).toFixed(1)}% дози
                </span>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    idx === 0 ? 'bg-blue-600' : idx === 1 ? 'bg-teal-600' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${Math.min(100, dose * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                <span>Внесок ефекту: {(ev.optionEfficacies[idx] * 100).toFixed(1)}%</span>
                <span>Ризик: {ev.optionRisks[idx].toFixed(3)}</span>
              </div>
            </div>
          );
        })}

        <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs">
          <div className="flex justify-between font-mono tabular-nums text-slate-600">
            <span>Режим хроно:</span>
            <span className="text-slate-900">{(ev.genes[3] * 100).toFixed(0)}%</span>
          </div>
          <div className="flex justify-between font-mono tabular-nums text-slate-600">
            <span>Протекція:</span>
            <span className="text-slate-900">{(ev.genes[4] * 100).toFixed(0)}%</span>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-500 tabular-nums">
          Час пошуку для профілю: {runtimeMs.toFixed(2)} мс
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Профіль біомаркерів та рекомендовані лікувальні схеми
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {patient.label} ({patient.id}) · Обмеження: ризик ≤ {constraints.maxToxicity.toFixed(2)}, бюджет ≤ {constraints.maxBudget} у.о.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 border border-slate-200 rounded-md p-4">
          <h4 className="text-sm font-semibold text-slate-900 mb-3">
            Нормалізовані біомаркери [0..1]
          </h4>
          <div className="space-y-3">
            {BIOMARKER_NAMES.map((name, i) => {
              const val = patient.biomarkers[i];
              return (
                <div key={name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700">{name}</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {val.toFixed(3)}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      className="h-full bg-slate-700 rounded-full"
                      style={{ width: `${val * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
            <div>Опція 1: ефект 60%, ризик 0.10, вартість 950 у.о.</div>
            <div>Опція 2: ефект 40%, ризик 0.05, вартість 550 у.о.</div>
            <div>Опція 3: ефект 70%, ризик 0.20, вартість 1200 у.о.</div>
          </div>
        </div>

        <div className="lg:col-span-4">
          {renderRegimenColumn(
            'Детермінований ГА',
            'text-teal-700',
            det.best,
            det.runtimeMs,
            'Єдина відтворювана траєкторія'
          )}
        </div>

        <div className="lg:col-span-4">
          {renderRegimenColumn(
            'Багатокритеріальний ГА (NSGA-II)',
            'text-blue-700',
            activePareto.eval,
            moga.runtimeMs,
            activePareto === moga.kneeSolution
              ? `Точка балансу з фронту Парето (${moga.paretoFront.length} рішень)`
              : `Обране рішення #${selectedParetoIndex + 1} з фронту Парето`
          )}
        </div>
      </div>
    </div>
  );
};
