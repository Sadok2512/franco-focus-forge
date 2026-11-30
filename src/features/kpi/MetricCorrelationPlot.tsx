import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CORRELATION_TOLERANCE_S,
  correlationPairs,
  type CorrelationSample,
} from "./graph-correlation";

type PlotSeries = {
  code: string;
  label: string;
  unit: string;
  color: string;
  points: readonly CorrelationSample[];
};

const axisLabel = (label: string, unit: string) => (unit ? `${label} (${unit})` : label);

/** 3.5 px dot without outline: dense clouds stay readable. */
const CorrelationDot = ({ cx, cy, fill }: { cx?: number; cy?: number; fill?: string }) =>
  cx == null || cy == null ? null : (
    <circle cx={cx} cy={cy} r={1.75} fill={fill} fillOpacity={0.7} stroke="none" />
  );

/** X-Y view: the chosen metric on the horizontal axis, every other visible
 * series on the vertical axis, one dot per pair of real samples. */
export function MetricCorrelationPlot({ x, series }: { x: PlotSeries; series: PlotSeries[] }) {
  const { t } = useTranslation();
  const plotted = useMemo(
    () => series.map((item) => ({ ...item, pairs: correlationPairs(x.points, item.points) })),
    [series, x.points],
  );
  const total = plotted.reduce((sum, item) => sum + item.pairs.length, 0);
  const units = [...new Set(series.map((item) => item.unit).filter(Boolean))];
  const yLabel =
    series.length === 1
      ? axisLabel(series[0]!.label, series[0]!.unit)
      : units.length === 1
        ? units[0]!
        : "";

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-card"
      data-testid="metric-correlation-plot"
      data-x-series={x.code}
      data-paired-points={total}
    >
      <p className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 px-3 pt-1 text-[11px] text-muted-foreground">
        {series.length === 1 && (
          <strong
            className="text-[13px] font-semibold text-foreground"
            data-testid="metric-correlation-title"
          >
            {t("graphSeries.xyTitle", { x: x.label, y: series[0]!.label })}
          </strong>
        )}
        <span>
          {t("graphSeries.xyCaption", {
            x: axisLabel(x.label, x.unit),
            count: total,
            tolerance: CORRELATION_TOLERANCE_S,
          })}
        </span>
        {plotted.map((item) => (
          <span key={item.code} className="inline-flex items-center gap-1.5 text-foreground">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </span>
        ))}
      </p>
      {total === 0 ? (
        <p role="status" className="p-4 text-xs text-muted-foreground">
          {t("graphSeries.xyEmpty", { tolerance: CORRELATION_TOLERANCE_S })}
        </p>
      ) : (
        <div className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 8, right: 16, left: 4, bottom: 22 }}>
              <CartesianGrid stroke="#e2e8f0" />
              <XAxis
                type="number"
                dataKey="x"
                name={x.label}
                domain={["auto", "auto"]}
                tick={{ fontSize: 10 }}
                label={{
                  value: axisLabel(x.label, x.unit),
                  position: "insideBottom",
                  offset: -12,
                  fontSize: 11,
                  fill: "#64748b",
                }}
              />
              <YAxis
                type="number"
                dataKey="y"
                domain={["auto", "auto"]}
                tick={{ fontSize: 10 }}
                width={48}
                {...(yLabel
                  ? {
                      label: {
                        value: yLabel,
                        angle: -90,
                        position: "insideLeft",
                        fontSize: 11,
                        fill: "#64748b",
                      },
                    }
                  : {})}
              />
              <Tooltip
                cursor={{ stroke: "#94a3b8", strokeDasharray: "2 2" }}
                content={({ active, payload }) => {
                  const entry = active ? payload?.[0] : undefined;
                  const point = entry?.payload as
                    | {
                        x: number;
                        y: number;
                        t_rel_s: number;
                        seq: number;
                        label: string;
                        unit: string;
                      }
                    | undefined;
                  if (!point) return null;
                  return (
                    <div
                      className="rounded-md border bg-white px-2 py-1 text-[11px] tabular-nums shadow-sm"
                      style={{ borderColor: "#dce2ea" }}
                    >
                      <div>
                        {x.label}: <strong>{point.x}</strong> {x.unit}
                      </div>
                      <div>
                        {point.label}: <strong>{point.y}</strong> {point.unit}
                      </div>
                      <div className="text-muted-foreground">
                        {point.t_rel_s.toFixed(3)} s · seq {point.seq}
                      </div>
                    </div>
                  );
                }}
              />
              {plotted.map((item) => (
                <Scatter
                  key={item.code}
                  name={item.label}
                  data={item.pairs.map((pair) => ({ ...pair, label: item.label, unit: item.unit }))}
                  fill={item.color}
                  shape={<CorrelationDot />}
                  isAnimationActive={false}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
