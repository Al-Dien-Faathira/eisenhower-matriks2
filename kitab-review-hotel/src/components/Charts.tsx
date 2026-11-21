import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Grafik satu seri: satu warna (primary), tooltip saat hover/tap, sumbu & grid samar.
const tooltipStyle = {
  contentStyle: {
    background: 'rgb(var(--surface))',
    border: '1px solid rgb(var(--line))',
    borderRadius: 12,
    color: 'rgb(var(--ink))',
    fontSize: 12,
    padding: '6px 10px',
  },
  labelStyle: { fontWeight: 700, color: 'rgb(var(--ink))' },
  itemStyle: { color: 'rgb(var(--ink))' },
  cursor: { fill: 'rgb(var(--soft) / .6)' },
};

export function SimpleBar({
  data,
  label,
  onBarClick,
  height = 220,
  horizontal,
}: {
  data: { name: string; value: number }[];
  label: string;
  onBarClick?: (name: string) => void;
  height?: number;
  horizontal?: boolean;
}) {
  if (horizontal) {
    return (
      <ResponsiveContainer width="100%" height={Math.max(height, data.length * 34 + 20)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" width={96} tickLine={false} axisLine={false} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => [v, label]} />
          <Bar dataKey="value" name={label} fill="rgb(var(--primary))" radius={[0, 4, 4, 0]} barSize={18}
            onClick={(d: { name?: string }) => d?.name && onBarClick?.(d.name)} cursor={onBarClick ? 'pointer' : undefined} />
        </BarChart>
      </ResponsiveContainer>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={data.length > 5 ? -35 : 0} textAnchor={data.length > 5 ? 'end' : 'middle'} height={data.length > 5 ? 56 : 24} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} formatter={(v: number) => [v, label]} />
        <Bar dataKey="value" name={label} fill="rgb(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={36}
          onClick={(d: { name?: string }) => d?.name && onBarClick?.(d.name)} cursor={onBarClick ? 'pointer' : undefined} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SimpleLine({ data, label, height = 200 }: { data: { name: string; value: number }[]; label: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="name" tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <Tooltip {...tooltipStyle} cursor={{ stroke: 'rgb(var(--muted))', strokeDasharray: '3 3' }} formatter={(v: number) => [v, label]} />
        <Line type="monotone" dataKey="value" name={label} stroke="rgb(var(--primary))" strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'rgb(var(--surface))' }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
