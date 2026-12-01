import React from 'react';
import { PatientComparisonRow } from '../engine/algorithms';

interface PatientsTableProps {
  rows: PatientComparisonRow[];
  selectedPatientId: string;
  onSelectPatient: (patientId: string) => void;
}

export const PatientsTable: React.FC<PatientsTableProps> = ({
  rows,
  selectedPatientId,
  onSelectPatient,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Результати серії прогонів по 15 синтетичних пацієнтських профілях
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Натисніть рядок пацієнта для детального аналізу його фронту Парето та дозувань
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <th className="py-2.5 px-4 whitespace-nowrap">Профіль</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Біомаркери (b₁..b₅)</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">DetGA ефект</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">DetGA ризик</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">DetGA час</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">MOGA ефект</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">MOGA ризик</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Парето</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">MOGA час</th>
              <th className="py-2.5 px-4 whitespace-nowrap">Статус</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
            {rows.map((row) => {
              const isSelected = row.patient.id === selectedPatientId;
              const detOk = row.det.best.isFeasible;
              const mogaOk = row.moga.kneeSolution.eval.isFeasible;
              return (
                <tr
                  key={row.patient.id}
                  onClick={() => onSelectPatient(row.patient.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 text-slate-900'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <td className="py-2.5 px-4 font-sans font-medium text-slate-900 whitespace-nowrap">
                    {row.patient.id}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                    [{row.patient.biomarkers.map((b) => b.toFixed(2)).join(', ')}]
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-teal-700">
                    {(row.det.best.efficacy * 100).toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {row.det.best.risk.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {row.det.runtimeMs.toFixed(2)} мс
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-blue-700">
                    {(row.moga.kneeSolution.eval.efficacy * 100).toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {row.moga.kneeSolution.eval.risk.toFixed(3)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-600">
                    {row.moga.paretoFront.length}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {row.moga.runtimeMs.toFixed(2)} мс
                  </td>
                  <td className="py-2.5 px-4 font-sans whitespace-nowrap">
                    {detOk && mogaOk ? (
                      <span className="text-emerald-700 font-medium">В межах норми</span>
                    ) : (
                      <span className="text-amber-700 font-medium">Частк. обмеж.</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
