import React, { useMemo, useState } from 'react';
import {
  AggregateMetrics,
  PatientComparisonRow,
  ParetoSolution,
} from '../engine/algorithms';
import { ClinicalConstraints } from '../engine/medicineModel';

interface ParetoFrontChartProps {
  row: PatientComparisonRow;
  constraints: ClinicalConstraints;
  selectedParetoIndex: number;
  onSelectPareto: (index: number) => void;
}

export const ParetoFrontChart: React.FC<ParetoFrontChartProps> = ({
  row,
  constraints,
  selectedParetoIndex,
  onSelectPareto,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoverDet, setHoverDet] = useState(false);

  const width = 640;
  const height = 340;
  const pad = { top: 24, right: 28, bottom: 46, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const pareto = row.moga.paretoFront;
  const dominated = row.moga.dominatedSample;
  const detEval = row.det.best;

  const { xMin, xMax, yMin, yMax } = useMemo(() => {
    const allPoints = [
      ...pareto.map((p) => p.eval),
      ...dominated.map((d) => d.eval),
      detEval,
    ];
    const maxR = Math.max(
      constraints.maxToxicity * 1.15,
      ...allPoints.map((p) => p.risk * 1.05)
    );
    const minR = Math.max(0, Math.min(...allPoints.map((p) => p.risk)) * 0.85);
    const minE = Math.max(20, Math.floor((Math.min(...allPoints.map((p) => p.efficacy * 100)) - 6) / 5) * 5);
    const maxE = Math.min(100, Math.ceil((Math.max(...allPoints.map((p) => p.efficacy * 100)) + 4) / 5) * 5);
    return {
      xMin: Number(minR.toFixed(2)),
      xMax: Number(Math.max(0.32, maxR).toFixed(2)),
      yMin: minE,
      yMax: Math.max(minE + 10, maxE),
    };
  }, [pareto, dominated, detEval, constraints.maxToxicity]);

  const scaleX = (risk: number) =>
    pad.left + ((risk - xMin) / (xMax - xMin || 1)) * plotW;
  const scaleY = (effPct: number) =>
    pad.top + plotH - ((effPct - yMin) / (yMax - yMin || 1)) * plotH;

  const xTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count + 1 }, (_, i) => xMin + ((xMax - xMin) * i) / count);
  }, [xMin, xMax]);

  const yTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count + 1 }, (_, i) => yMin + ((yMax - yMin) * i) / count);
  }, [yMin, yMax]);

  const feasiblePareto = pareto.filter((p) => p.eval.isFeasible);
  const paretoLinePoints = (feasiblePareto.length > 0 ? feasiblePareto : pareto)
    .map((p) => `${scaleX(p.eval.risk).toFixed(1)},${scaleY(p.eval.efficacy * 100).toFixed(1)}`)
    .join(' ');

  const activePareto: ParetoSolution | undefined =
    pareto[selectedParetoIndex] ?? row.moga.kneeSolution;

  const limitX = scaleX(constraints.maxToxicity);

  const inspected =
    hoveredIdx !== null
      ? {
          title: `Рішення Парето #${hoveredIdx + 1}`,
          eff: pareto[hoveredIdx].eval.efficacy * 100,
          risk: pareto[hoveredIdx].eval.risk,
          cost: pareto[hoveredIdx].eval.cost,
          feasible: pareto[hoveredIdx].eval.isFeasible,
          x: scaleX(pareto[hoveredIdx].eval.risk),
          y: scaleY(pareto[hoveredIdx].eval.efficacy * 100),
        }
      : hoverDet
      ? {
          title: 'Детермінований ГА',
          eff: detEval.efficacy * 100,
          risk: detEval.risk,
          cost: detEval.cost,
          feasible: detEval.isFeasible,
          x: scaleX(detEval.risk),
          y: scaleY(detEval.efficacy * 100),
        }
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Фронт Парето: лікувальний ефект та побічні дії
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {row.patient.label} ({row.patient.id}) — оберіть точку на фронті Парето для перегляду дозувань
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
            Фронт Парето (MOGA)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-teal-600 rotate-45 inline-block" />
            Детермінований ГА
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-dashed border-rose-500 inline-block" />
            Ліміт токсичності ({constraints.maxToxicity.toFixed(2)})
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none cursor-crosshair"
          role="img"
          aria-label="Графік фронту Парето"
        >
          {yTicks.map((tick, idx) => {
            const y = scaleY(tick);
            return (
              <g key={`y-${idx}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[11px] tabular-nums"
                >
                  {tick.toFixed(0)}%
                </text>
              </g>
            );
          })}

          {xTicks.map((tick, idx) => {
            const x = scaleX(tick);
            return (
              <g key={`x-${idx}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={height - pad.bottom}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={height - pad.bottom + 18}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[11px] tabular-nums"
                >
                  {tick.toFixed(2)}
                </text>
              </g>
            );
          })}

          {constraints.maxToxicity <= xMax && (
            <g>
              <rect
                x={limitX}
                y={pad.top}
                width={Math.max(0, width - pad.right - limitX)}
                height={plotH}
                fill="#FEF2F2"
                opacity={0.65}
              />
              <line
                x1={limitX}
                y1={pad.top}
                x2={limitX}
                y2={height - pad.bottom}
                stroke="#E11D48"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={limitX - 6}
                y={pad.top + 14}
                textAnchor="end"
                className="fill-rose-600 font-mono text-[10px]"
              >
                Поріг {constraints.maxToxicity.toFixed(2)}
              </text>
            </g>
          )}

          <line
            x1={pad.left}
            y1={height - pad.bottom}
            x2={width - pad.right}
            y2={height - pad.bottom}
            stroke="#94A3B8"
            strokeWidth={1.2}
          />
          <line
            x1={pad.left}
            y1={pad.top}
            x2={pad.left}
            y2={height - pad.bottom}
            stroke="#94A3B8"
            strokeWidth={1.2}
          />

          <text
            x={pad.left + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-600 text-[12px] font-medium"
          >
            Ймовірність побічних дій (сумарний ризик)
          </text>
          <text
            x={16}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
            className="fill-slate-600 text-[12px] font-medium"
          >
            Лікувальний ефект (%)
          </text>

          {dominated.map((sol, idx) => (
            <circle
              key={`dom-${idx}`}
              cx={scaleX(sol.eval.risk)}
              cy={scaleY(sol.eval.efficacy * 100)}
              r={3}
              fill="#CBD5E1"
              opacity={0.75}
            />
          ))}

          {pareto.length > 1 && (
            <polyline
              fill="none"
              stroke="#2563EB"
              strokeWidth={1.8}
              strokeOpacity={0.65}
              points={paretoLinePoints}
            />
          )}

          {pareto.map((sol, idx) => {
            const cx = scaleX(sol.eval.risk);
            const cy = scaleY(sol.eval.efficacy * 100);
            const isSelected = activePareto && sol === activePareto;
            const isKnee = sol === row.moga.kneeSolution;

            return (
              <g
                key={`pareto-${idx}`}
                className="cursor-pointer"
                onClick={() => onSelectPareto(idx)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={9}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth={1.8}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5.5 : isKnee ? 5 : 4.2}
                  fill={sol.eval.isFeasible ? '#2563EB' : '#F43F5E'}
                  stroke="#FFFFFF"
                  strokeWidth={1.3}
                />
              </g>
            );
          })}

          {(() => {
            const dx = scaleX(detEval.risk);
            const dy = scaleY(detEval.efficacy * 100);
            return (
              <g
                className="cursor-pointer"
                onMouseEnter={() => setHoverDet(true)}
                onMouseLeave={() => setHoverDet(false)}
              >
                <polygon
                  points={`${dx},${dy - 7} ${dx + 7},${dy} ${dx},${dy + 7} ${dx - 7},${dy}`}
                  fill="#0D9488"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              </g>
            );
          })()}

          {inspected && (
            <g
              transform={`translate(${
                inspected.x > width - 200 ? inspected.x - 186 : inspected.x + 12
              }, ${inspected.y < 85 ? inspected.y + 10 : inspected.y - 72})`}
            >
              <rect
                width={174}
                height={66}
                rx={6}
                fill="#0F172A"
                fillOpacity={0.94}
              />
              <text x={10} y={18} className="fill-white text-[11px] font-medium">
                {inspected.title}
              </text>
              <text
                x={10}
                y={35}
                className="fill-slate-200 font-mono text-[10.5px] tabular-nums"
              >
                Ефект: {inspected.eff.toFixed(2)}% · Ризик: {inspected.risk.toFixed(3)}
              </text>
              <text
                x={10}
                y={52}
                className="fill-slate-300 font-mono text-[10.5px] tabular-nums"
              >
                Вартість: {inspected.cost.toFixed(0)} у.о. {inspected.feasible ? '' : '(поруш.)'}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

interface ConvergenceChartProps {
  aggregate: AggregateMetrics;
  selectedRow: PatientComparisonRow;
}

export const ConvergenceChart: React.FC<ConvergenceChartProps> = ({
  aggregate,
  selectedRow,
}) => {
  const [scope, setScope] = useState<'cohort' | 'patient'>('cohort');
  const [metric, setMetric] = useState<'efficacy' | 'risk'>('efficacy');
  const [hoverGen, setHoverGen] = useState<number | null>(null);

  const detSeries =
    scope === 'cohort'
      ? metric === 'efficacy'
        ? aggregate.detMeanEfficacyCurve
        : aggregate.detMeanRiskCurve
      : metric === 'efficacy'
      ? selectedRow.det.efficacyHistory
      : selectedRow.det.riskHistory;

  const mogaSeries =
    scope === 'cohort'
      ? metric === 'efficacy'
        ? aggregate.mogaMeanEfficacyCurve
        : aggregate.mogaMeanRiskCurve
      : metric === 'efficacy'
      ? selectedRow.moga.efficacyHistory
      : selectedRow.moga.riskHistory;

  const width = 640;
  const height = 290;
  const pad = { top: 20, right: 24, bottom: 42, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const gens = Math.max(1, detSeries.length);

  const { yMin, yMax } = useMemo(() => {
    const all = [...detSeries, ...mogaSeries];
    if (all.length === 0) return { yMin: 0, yMax: 100 };
    const minVal = Math.min(...all);
    const maxVal = Math.max(...all);
    const span = maxVal - minVal || (metric === 'efficacy' ? 5 : 0.05);
    return {
      yMin: Math.max(0, minVal - span * 0.12),
      yMax: maxVal + span * 0.12,
    };
  }, [detSeries, mogaSeries, metric]);

  const scaleX = (genIdx: number) =>
    pad.left + (genIdx / Math.max(1, gens - 1)) * plotW;
  const scaleY = (val: number) =>
    pad.top + plotH - ((val - yMin) / (yMax - yMin || 1)) * plotH;

  const buildPath = (series: number[]) =>
    series
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i).toFixed(1)} ${scaleY(v).toFixed(1)}`)
      .join(' ');

  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  const xTicks = Array.from({ length: 5 }, (_, i) =>
    Math.round(((gens - 1) * i) / 4)
  );

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    if (relX < pad.left || relX > width - pad.right) {
      setHoverGen(null);
      return;
    }
    const idx = Math.round(((relX - pad.left) / plotW) * (gens - 1));
    setHoverGen(Math.max(0, Math.min(gens - 1, idx)));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Динаміка збіжності за поколіннями
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {scope === 'cohort'
              ? 'Усереднено по 15 пацієнтських профілях'
              : `Профіль ${selectedRow.patient.label} (${selectedRow.patient.id})`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-0.5 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => setMetric('efficacy')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                metric === 'efficacy'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ефект (%)
            </button>
            <button
              type="button"
              onClick={() => setMetric('risk')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                metric === 'risk'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ризик
            </button>
          </div>
          <div className="inline-flex bg-slate-100 p-0.5 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => setScope('cohort')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                scope === 'cohort'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              15 профілів
            </button>
            <button
              type="button"
              onClick={() => setScope('patient')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                scope === 'patient'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Обраний пацієнт
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-5 text-xs text-slate-600 mb-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-teal-600 inline-block" />
          Детермінований ГА
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-blue-600 inline-block" />
          Багатокритеріальний ГА (NSGA-II компроміс)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverGen(null)}
        role="img"
        aria-label="Криві збіжності алгоритмів"
      >
        {yTicks.map((tick, idx) => {
          const y = scaleY(tick);
          return (
            <g key={`cy-${idx}`}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[11px] tabular-nums"
              >
                {metric === 'efficacy' ? `${tick.toFixed(1)}%` : tick.toFixed(3)}
              </text>
            </g>
          );
        })}

        {xTicks.map((genIdx, idx) => {
          const x = scaleX(genIdx);
          return (
            <g key={`cx-${idx}`}>
              <line
                x1={x}
                y1={pad.top}
                x2={x}
                y2={height - pad.bottom}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={x}
                y={height - pad.bottom + 18}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[11px] tabular-nums"
              >
                {genIdx + 1}
              </text>
            </g>
          );
        })}

        <line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          stroke="#94A3B8"
          strokeWidth={1.2}
        />
        <line
          x1={pad.left}
          y1={pad.top}
          x2={pad.left}
          y2={height - pad.bottom}
          stroke="#94A3B8"
          strokeWidth={1.2}
        />

        <text
          x={pad.left + plotW / 2}
          y={height - 8}
          textAnchor="middle"
          className="fill-slate-600 text-[12px] font-medium"
        >
          Покоління
        </text>

        {detSeries.length > 0 && (
          <path d={buildPath(detSeries)} fill="none" stroke="#0D9488" strokeWidth={2.1} />
        )}
        {mogaSeries.length > 0 && (
          <path d={buildPath(mogaSeries)} fill="none" stroke="#2563EB" strokeWidth={2.1} />
        )}

        {hoverGen !== null && detSeries[hoverGen] !== undefined && (
          <g>
            <line
              x1={scaleX(hoverGen)}
              y1={pad.top}
              x2={scaleX(hoverGen)}
              y2={height - pad.bottom}
              stroke="#64748B"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <circle
              cx={scaleX(hoverGen)}
              cy={scaleY(detSeries[hoverGen])}
              r={4}
              fill="#0D9488"
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
            <circle
              cx={scaleX(hoverGen)}
              cy={scaleY(mogaSeries[hoverGen])}
              r={4}
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
            <g
              transform={`translate(${
                scaleX(hoverGen) > width - 200
                  ? scaleX(hoverGen) - 180
                  : scaleX(hoverGen) + 10
              }, ${pad.top + 6})`}
            >
              <rect width={168} height={58} rx={6} fill="#0F172A" fillOpacity={0.94} />
              <text x={10} y={17} className="fill-white text-[11px] font-medium">
                Покоління {hoverGen + 1}
              </text>
              <text x={10} y={34} className="fill-teal-300 font-mono text-[10.5px] tabular-nums">
                DetGA: {metric === 'efficacy' ? `${detSeries[hoverGen].toFixed(2)}%` : detSeries[hoverGen].toFixed(3)}
              </text>
              <text x={10} y={49} className="fill-blue-300 font-mono text-[10.5px] tabular-nums">
                MOGA: {metric === 'efficacy' ? `${mogaSeries[hoverGen].toFixed(2)}%` : mogaSeries[hoverGen].toFixed(3)}
              </text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};

interface ComparisonMetricsChartsProps {
  aggregate: AggregateMetrics;
  constraints: ClinicalConstraints;
}

interface SingleBarCardProps {
  title: string;
  subtitle: string;
  unit: string;
  detMean: number;
  detStd: number;
  mogaMean: number;
  mogaStd: number;
  decimals: number;
  higherIsBetter: boolean;
  thresholdLine?: number;
}

const SingleBarCard: React.FC<SingleBarCardProps> = ({
  title,
  subtitle,
  unit,
  detMean,
  detStd,
  mogaMean,
  mogaStd,
  decimals,
  higherIsBetter,
  thresholdLine,
}) => {
  const width = 320;
  const height = 210;
  const pad = { top: 20, right: 20, bottom: 34, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(
    detMean + detStd,
    mogaMean + mogaStd,
    thresholdLine ?? 0
  );
  const yMax = rawMax > 0 ? rawMax * 1.18 : 1;

  const scaleY = (v: number) => pad.top + plotH - (v / yMax) * plotH;
  const barW = 54;
  const detX = pad.left + plotW * 0.28 - barW / 2;
  const mogaX = pad.left + plotW * 0.72 - barW / 2;

  const ticks = [0, yMax * 0.33, yMax * 0.66, yMax];

  const detWins = higherIsBetter ? detMean >= mogaMean : detMean <= mogaMean;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="mb-2">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        {ticks.map((t, i) => {
          const y = scaleY(t);
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={pad.left - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px] tabular-nums"
              >
                {t.toFixed(decimals)}
              </text>
            </g>
          );
        })}

        {thresholdLine !== undefined && thresholdLine <= yMax && (
          <g>
            <line
              x1={pad.left}
              y1={scaleY(thresholdLine)}
              x2={width - pad.right}
              y2={scaleY(thresholdLine)}
              stroke="#E11D48"
              strokeWidth={1.3}
              strokeDasharray="4 3"
            />
            <text
              x={width - pad.right}
              y={scaleY(thresholdLine) - 4}
              textAnchor="end"
              className="fill-rose-600 font-mono text-[9.5px]"
            >
              Поріг {thresholdLine.toFixed(2)}
            </text>
          </g>
        )}

        <rect
          x={detX}
          y={scaleY(detMean)}
          width={barW}
          height={Math.max(2, pad.top + plotH - scaleY(detMean))}
          rx={3}
          fill="#0D9488"
          fillOpacity={0.88}
        />
        <line
          x1={detX + barW / 2}
          y1={scaleY(detMean + detStd)}
          x2={detX + barW / 2}
          y2={scaleY(Math.max(0, detMean - detStd))}
          stroke="#0F172A"
          strokeWidth={1.4}
        />
        <line
          x1={detX + barW / 2 - 6}
          y1={scaleY(detMean + detStd)}
          x2={detX + barW / 2 + 6}
          y2={scaleY(detMean + detStd)}
          stroke="#0F172A"
          strokeWidth={1.4}
        />
        <line
          x1={detX + barW / 2 - 6}
          y1={scaleY(Math.max(0, detMean - detStd))}
          x2={detX + barW / 2 + 6}
          y2={scaleY(Math.max(0, detMean - detStd))}
          stroke="#0F172A"
          strokeWidth={1.4}
        />

        <rect
          x={mogaX}
          y={scaleY(mogaMean)}
          width={barW}
          height={Math.max(2, pad.top + plotH - scaleY(mogaMean))}
          rx={3}
          fill="#2563EB"
          fillOpacity={0.88}
        />
        <line
          x1={mogaX + barW / 2}
          y1={scaleY(mogaMean + mogaStd)}
          x2={mogaX + barW / 2}
          y2={scaleY(Math.max(0, mogaMean - mogaStd))}
          stroke="#0F172A"
          strokeWidth={1.4}
        />
        <line
          x1={mogaX + barW / 2 - 6}
          y1={scaleY(mogaMean + mogaStd)}
          x2={mogaX + barW / 2 + 6}
          y2={scaleY(mogaMean + mogaStd)}
          stroke="#0F172A"
          strokeWidth={1.4}
        />
        <line
          x1={mogaX + barW / 2 - 6}
          y1={scaleY(Math.max(0, mogaMean - mogaStd))}
          x2={mogaX + barW / 2 + 6}
          y2={scaleY(Math.max(0, mogaMean - mogaStd))}
          stroke="#0F172A"
          strokeWidth={1.4}
        />

        <line
          x1={pad.left}
          y1={pad.top + plotH}
          x2={width - pad.right}
          y2={pad.top + plotH}
          stroke="#94A3B8"
          strokeWidth={1.2}
        />

        <text
          x={detX + barW / 2}
          y={height - 10}
          textAnchor="middle"
          className="fill-slate-700 text-[11px] font-medium"
        >
          DetGA
        </text>
        <text
          x={mogaX + barW / 2}
          y={height - 10}
          textAnchor="middle"
          className="fill-slate-700 text-[11px] font-medium"
        >
          MOGA
        </text>
      </svg>

      <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums">
        <span className={detWins ? 'text-teal-700 font-semibold' : 'text-slate-600'}>
          DetGA: {detMean.toFixed(decimals)} ± {detStd.toFixed(decimals)} {unit}
        </span>
        <span className={!detWins ? 'text-blue-700 font-semibold' : 'text-slate-600'}>
          MOGA: {mogaMean.toFixed(decimals)} ± {mogaStd.toFixed(decimals)} {unit}
        </span>
      </div>
    </div>
  );
};

export const ComparisonMetricsCharts: React.FC<ComparisonMetricsChartsProps> = ({
  aggregate,
  constraints,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <SingleBarCard
        title="Якість лікувального ефекту"
        subtitle="Середнє ± SD по 15 пацієнтах (вище — краще)"
        unit="%"
        detMean={aggregate.detMeanEfficacy}
        detStd={aggregate.detStdEfficacy}
        mogaMean={aggregate.mogaMeanEfficacy}
        mogaStd={aggregate.mogaStdEfficacy}
        decimals={1}
        higherIsBetter={true}
      />
      <SingleBarCard
        title="Мінімізація побічних дій"
        subtitle="Сумарний ризик токсичності (нижче — краще)"
        unit=""
        detMean={aggregate.detMeanRisk}
        detStd={aggregate.detStdRisk}
        mogaMean={aggregate.mogaMeanRisk}
        mogaStd={aggregate.mogaStdRisk}
        decimals={3}
        higherIsBetter={false}
        thresholdLine={constraints.maxToxicity}
      />
      <SingleBarCard
        title="Швидкість пошуку стратегії"
        subtitle="Середній час на 1 пацієнта (нижче — швидше)"
        unit="мс"
        detMean={aggregate.detMeanTimeMs}
        detStd={aggregate.detStdTimeMs}
        mogaMean={aggregate.mogaMeanTimeMs}
        mogaStd={aggregate.mogaStdTimeMs}
        decimals={2}
        higherIsBetter={false}
      />
    </div>
  );
};
