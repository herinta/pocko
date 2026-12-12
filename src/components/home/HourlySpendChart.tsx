import React from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { HourlySpendPoint } from '../../types/pocko';
import { formatIDR, formatIDRCompact } from '../../utils/currency';

interface HourlySpendChartProps {
  data: HourlySpendPoint[];
  darkMode: boolean;
}

interface CustomLabelProps {
  x?: string | number;
  y?: string | number;
  width?: string | number;
  value?: unknown;
  index?: number;
}

export const HourlySpendChart: React.FC<HourlySpendChartProps> = ({ data, darkMode }) => {
  const maxAmount = Math.max(...data.map((d) => d.amount), 3_000);
  const scale = 10 ** Math.floor(Math.log10(maxAmount / 3));
  const step = Math.ceil(maxAmount / (3 * scale)) * scale;
  const ticks = [0, step, 2 * step, 3 * step];

  const renderPeakBadge = (props: CustomLabelProps) => {
    const x = Number(props.x ?? 0);
    const y = Number(props.y ?? 0);
    const width = Number(props.width ?? 0);
    const value = Number(props.value ?? 0);
    const index = props.index ?? 0;
    const item = data[index];
    if (!item?.highlight || value <= 0) return <g />;

    const cx = x + width / 2;
    const cy = Math.max(12, y - 12);
    const badgeLabel = formatIDRCompact(value);
    const badgeWidth = Math.max(36, badgeLabel.length * 6.5 + 10);

    return (
      <g>
        <rect
          x={cx - badgeWidth / 2}
          y={cy - 9}
          width={badgeWidth}
          height={18}
          rx={9}
          fill="#F59E0B"
        />
        <text
          x={cx}
          y={cy + 3.5}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={9.5}
          fontWeight={700}
        >
          {badgeLabel}
        </text>
      </g>
    );
  };

  return (
    <div className="h-[136px] w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 2, left: -12, bottom: 0 }} barCategoryGap="24%">
          <XAxis
            dataKey="hourLabel"
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={({ x, y, payload }) => {
              const point = data.find((d) => d.hourLabel === payload.value);
              if (!point?.axisTick) return <g />;
              return (
                <text
                  x={x}
                  y={Number(y) + 12}
                  textAnchor="middle"
                  fill={darkMode ? '#718096' : '#A1A1AA'}
                  fontSize={10}
                  fontWeight={600}
                >
                  {point.axisTick}
                </text>
              );
            }}
          />
          <YAxis
            orientation="right"
            domain={[0, ticks[3]]}
            ticks={ticks}
            axisLine={false}
            tickLine={false}
            width={44}
            tickFormatter={(v) => (v === 0 ? 'Rp0' : formatIDRCompact(Number(v)))}
            tick={{
              fill: darkMode ? '#64748B' : '#A1A1AA',
              fontSize: 9.5,
              fontWeight: 600,
            }}
          />
          <Tooltip
            cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,27,0.04)', radius: 8 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const pt = payload[0].payload as HourlySpendPoint;
              return (
                <div className="rounded-xl border border-zinc-900/10 bg-white px-2.5 py-1.5 text-xs shadow-lg dark:border-white/10 dark:bg-[#1E2E3B]">
                  <div className="font-semibold text-zinc-500 dark:text-zinc-400">{pt.hourLabel}</div>
                  <div className="tabular-nums font-bold text-zinc-900 dark:text-white">
                    {formatIDR(pt.amount)} spent
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="amount"
            radius={[6, 6, 4, 4]}
            maxBarSize={14}
            label={renderPeakBadge}
          >
            {data.map((entry, idx) => {
              let fill = darkMode ? '#223544' : '#DCE4F0';
              if (entry.highlight) {
                fill = '#3B82F6';
              } else if (entry.amount > 0) {
                fill = darkMode ? '#33536E' : '#93B4E8';
              }
              return <Cell key={`bar-${idx}`} fill={fill} />;
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
