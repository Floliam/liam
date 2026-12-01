import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

export default function WeekChart({ data }: { data: { d: string; xp: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <XAxis dataKey="d" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.05)' }} contentStyle={{ background: '#11142b', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }} formatter={(v: number) => [`${v} XP`, '']} />
        <Bar dataKey="xp" fill="#7c7cff" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
