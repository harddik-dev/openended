'use client'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { Summary } from '@/lib/api'

const COLORS = {
  supporting:  'var(--color-supporting)',
  contrasting: 'var(--color-contrasting)',
  mentioning:  'var(--color-mentioning)',
}

const LABELS = {
  supporting:  'Supporting',
  contrasting: 'Contrasting',
  mentioning:  'Mentioning',
}

// Recharts needs actual hex/rgb for SVG fill, not CSS vars — so we need static fallbacks
const FILL_COLORS = {
  supporting:  '#4ade80',
  contrasting: '#f87171',
  mentioning:  '#60a5fa',
}

interface Props { summary: Summary }

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const { name, value, total } = payload[0].payload
  return (
    <div
      className="px-3 py-2 text-xs font-mono rounded-xl shadow-xl"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
    >
      <p className="font-bold mb-0.5">{LABELS[name as keyof typeof LABELS]}</p>
      <p style={{ color: 'var(--text-muted)' }}>{value} citations ({Math.round(value / total * 100)}%)</p>
    </div>
  )
}

export default function DonutChart({ summary }: Props) {
  const total = (summary.supporting || 0) + (summary.contrasting || 0) + (summary.mentioning || 0)

  const data = (['supporting', 'contrasting', 'mentioning'] as const)
    .map((k) => ({ name: k, value: summary[k] || 0, total }))
    .filter((d) => d.value > 0)

  if (total === 0) return null

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-44 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={76}
              paddingAngle={3}
              dataKey="value"
              animationBegin={0}
              animationDuration={900}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={FILL_COLORS[entry.name as keyof typeof FILL_COLORS]}
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="font-display font-black text-2xl" style={{ color: 'var(--text-primary)' }}>{total}</span>
          <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>citations</span>
        </div>
      </div>

      {/* Legend */}
      <div className="w-full space-y-2.5">
        {(['supporting', 'contrasting', 'mentioning'] as const).map((k) => {
          const val = summary[k] || 0
          const pct = total > 0 ? Math.round(val / total * 100) : 0
          return (
            <div key={k} className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: FILL_COLORS[k] }} />
              <span className="text-xs font-body flex-1 capitalize" style={{ color: 'var(--text-secondary)' }}>{k}</span>
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{val}</span>
              <div className="w-14 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-overlay)' }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${pct}%`, background: FILL_COLORS[k] }}
                />
              </div>
              <span className="text-xs font-mono w-8 text-right" style={{ color: 'var(--text-faint)' }}>{pct}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
