import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartCard from "@/components/data/ChartCard";
import useThemeColors from "@/hooks/useThemeColors";
import { useI18n } from "@/i18n/I18nProvider";

// Every chart carries a text summary for screen readers, because the drawing
// itself is not readable.
function ScreenReaderSummary({ label }) {
  return <p className="sr-only">{label}</p>;
}

const chartTheme = (colors) => ({
  axis: {
    // Tick text is numbers and codes. Under an RTL paragraph an end-anchored
    // label grows to the right, so a y-axis label was drawn over the bars.
    tick: { fill: colors.axis, fontSize: 13, direction: "ltr" },
    tickLine: false,
    axisLine: false,
  },
  tooltip: {
    contentStyle: {
      background: colors.tooltipBg,
      border: `1px solid ${colors.tooltipBorder}`,
      borderRadius: 12,
      color: colors.tooltipText,
      fontSize: 13,
      padding: "8px 12px",
    },
    labelStyle: {
      color: colors.tooltipText,
      fontWeight: 600,
      marginBottom: 2,
    },
    itemStyle: { color: colors.tooltipText },
    cursor: { fill: colors.cursor },
  },
  // Recharts renders its own legend icon with a generated English accessible
  // name ("<label> legend icon"). Drawing the legend here keeps the Arabic
  // labels clean and still exposes the colour swatches to screen readers.
  legend: {
    content: ({ payload = [] }) => (
      <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 text-[13px]">
        {payload.map((entry) => (
          <li key={entry.value} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="rounded-pill px-1.5 py-0.5 text-text-2 dark:bg-surface-sunken">
              {entry.value}
            </span>
          </li>
        ))}
      </ul>
    ),
  },
});

export function BarChartBox({
  title,
  description,
  actions,
  icon,
  accent,
  data = [],
  xKey,
  series = [],
  emptyMessage,
  valueFormatter = (value) => value,
  tickFormatter,
  labelFormatter,
  summary,
  height,
}) {
  const colors = useThemeColors();
  const { direction } = useI18n();
  const isRtl = direction === "rtl";
  const { axis, tooltip, legend } = chartTheme(colors);
  const readable = summary ?? `${title}.`;
  const axisTick = tickFormatter ?? valueFormatter;
  const values = data.map((row) => Number(row[series[0]?.key]) || 0);
  const highest = values.length ? Math.max(...values) : -1;
  const gradientId = `bar-${title.replace(/\W/g, "")}`;

  return (
    <ChartCard
      title={title}
      description={description}
      actions={actions}
      icon={icon}
      accent={accent}
      empty={data.length === 0}
      emptyMessage={emptyMessage}
      height={height}
    >
      <figure className="h-full w-full">
        <ScreenReaderSummary label={readable} />
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={isRtl ? { top: 8, left: 8, right: 0, bottom: 0 } : { top: 8, right: 8, left: 0, bottom: 0 }}
          >
            <defs>
              {series.map((item, index) => (
                <linearGradient
                  key={item.key}
                  id={`${gradientId}-${index}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor={item.color ?? colors.series[index % colors.series.length]}
                    stopOpacity={1}
                  />
                  <stop
                    offset="100%"
                    stopColor={item.color ?? colors.series[index % colors.series.length]}
                    stopOpacity={0.55}
                  />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid stroke={colors.grid} strokeDasharray="3 4" vertical={false} />
            {/* Labels stay flat: a rotated label is unreadable on a phone. */}
            <XAxis
              dataKey={xKey}
              {...axis}
              interval={data.length > 4 ? "preserveStartEnd" : 0}
              minTickGap={8}
              height={30}
              reversed={isRtl}
              tickFormatter={labelFormatter}
            />
            <YAxis
              {...axis}
              // Recharts wraps a tick that does not fit its width, which broke
              // a compact amount onto two lines on a phone.
              width={72}
              // One axis side for both directions: a right-hand axis in RTL
              // drew its labels back over the bars.
              orientation="left"
              tickFormatter={axisTick}
            />
            <Tooltip
              {...tooltip}
              formatter={valueFormatter}
              labelFormatter={labelFormatter}
            />

            {series.length > 1 ? <Legend {...legend} /> : null}

            {series.map((item, index) => (
              <Bar
                key={item.key}
                dataKey={item.key}
                name={item.label ?? item.key}
                fill={`url(#${gradientId}-${index})`}
                radius={[10, 10, 0, 0]}
                maxBarSize={44}
                isAnimationActive={false}
              >
                {/* the tallest bar carries the accent */}
                {data.map((row, rowIndex) =>
                  series.length === 1 && Number(row[item.key]) === highest ? (
                    <Cell key={rowIndex} fill={colors.accent} />
                  ) : null
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </figure>
    </ChartCard>
  );
}

export function LineChartBox({
  title,
  description,
  actions,
  icon,
  accent,
  data = [],
  xKey,
  series = [],
  emptyMessage,
  valueFormatter = (value) => value,
  tickFormatter,
  labelFormatter,
  summary,
  height,
}) {
  const colors = useThemeColors();
  const { direction } = useI18n();
  const isRtl = direction === "rtl";
  const { axis, tooltip, legend } = chartTheme(colors);
  const readable = summary ?? `${title}.`;
  const axisTick = tickFormatter ?? valueFormatter;
  const gradientId = `area-${title.replace(/\W/g, "")}`;

  return (
    <ChartCard
      title={title}
      description={description}
      actions={actions}
      icon={icon}
      accent={accent}
      empty={data.length === 0}
      emptyMessage={emptyMessage}
      height={height}
    >
      <figure className="h-full w-full">
        <ScreenReaderSummary label={readable} />
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={isRtl ? { top: 8, left: 12, right: 0, bottom: 0 } : { top: 8, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              {series.map((item, index) => (
                <linearGradient
                  key={item.key}
                  id={`${gradientId}-${index}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor={item.color ?? colors.primary}
                    stopOpacity={colors.areaTop}
                  />
                  <stop
                    offset="100%"
                    stopColor={item.color ?? colors.primary}
                    stopOpacity={colors.areaBottom}
                  />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid stroke={colors.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey={xKey}
              {...axis}
              interval="preserveStartEnd"
              minTickGap={16}
              height={30}
              reversed={isRtl}
              tickFormatter={labelFormatter}
            />
            <YAxis
              {...axis}
              // Recharts wraps a tick that does not fit its width, which broke
              // a compact amount onto two lines on a phone.
              width={72}
              // One axis side for both directions: a right-hand axis in RTL
              // drew its labels back over the bars.
              orientation="left"
              tickFormatter={axisTick}
            />
            <Tooltip
              {...tooltip}
              formatter={valueFormatter}
              labelFormatter={labelFormatter}
            />

            {series.length > 1 ? <Legend {...legend} /> : null}

            {series.map((item, index) => (
              <Area
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label ?? item.key}
                stroke={item.color ?? colors.primary}
                strokeWidth={2.5}
                fill={`url(#${gradientId}-${index})`}
                dot={false}
                activeDot={{
                  r: 4,
                  strokeWidth: 2,
                  stroke: colors.surface,
                }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </figure>
    </ChartCard>
  );
}

export function PieChartBox({
  title,
  description,
  actions,
  icon,
  accent,
  data = [],
  nameKey = "name",
  valueKey = "value",
  emptyMessage,
  valueFormatter = (value) => value,
  summary,
  height,
}) {
  const colors = useThemeColors();
  const { tooltip, legend } = chartTheme(colors);
  const readable =
    summary ??
    `${title}. ${data.map((row) => `${row[nameKey]} ${row[valueKey]}`).join(", ")}.`;
  const total = data.reduce((sum, row) => sum + (Number(row[valueKey]) || 0), 0);

  return (
    <ChartCard
      title={title}
      description={description}
      actions={actions}
      icon={icon}
      accent={accent}
      empty={data.length === 0}
      emptyMessage={emptyMessage}
      height={height}
    >
      <figure className="h-full w-full">
        <ScreenReaderSummary label={readable} />
        <div className="relative h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip {...tooltip} formatter={valueFormatter} />
              <Pie
                data={data}
                dataKey={valueKey}
                nameKey={nameKey}
                innerRadius="72%"
                outerRadius="92%"
                paddingAngle={2}
                cornerRadius={6}
                isAnimationActive={false}
              >
                {data.map((row, index) => (
                  <Cell
                    key={row[nameKey]}
                    fill={colors.series[index % colors.series.length]}
                    stroke="none"
                  />
                ))}
              </Pie>
              <Legend {...legend} />
            </PieChart>
          </ResponsiveContainer>

          {/* the total sits in the middle of the donut */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6"
          >
            <span className="font-display text-[26px] font-extrabold tabular-nums text-text">
              {total}
            </span>
          </div>
        </div>
      </figure>
    </ChartCard>
  );
}
