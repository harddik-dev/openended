'use client'
import { useState, useMemo } from 'react'
import { ChevronUp, ChevronDown, Search, SlidersHorizontal } from 'lucide-react'
import { Citation } from '@/lib/api'

interface Props { citations: Citation[] }
type SortKey = 'ref_id' | 'classification' | 'confidence'

const BADGE_CLASSES = {
  supporting:  'badge-supporting',
  contrasting: 'badge-contrasting',
  mentioning:  'badge-mentioning',
}

const DOT_COLORS = {
  supporting:  'var(--color-supporting)',
  contrasting: 'var(--color-contrasting)',
  mentioning:  'var(--color-mentioning)',
}

function ConfidenceBar({ value }: { value: number }) {
  const color = value >= 0.85
    ? 'var(--color-supporting)'
    : value >= 0.65
      ? '#facc15'
      : 'var(--color-contrasting)'

  return (
    <div className="flex items-center gap-2">
      <div className="confidence-bar w-16">
        <div className="h-full rounded-full transition-all" style={{ width: `${value * 100}%`, background: color }} />
      </div>
      <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{(value * 100).toFixed(0)}%</span>
    </div>
  )
}

export default function CitationTable({ citations }: Props) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('confidence')
  const [sortAsc, setSortAsc] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc)
    else { setSortKey(key); setSortAsc(false) }
  }

  const filtered = useMemo(() => {
    return citations
      .filter((c) => {
        if (filter !== 'all' && c.classification !== filter) return false
        if (search) {
          const q = search.toLowerCase()
          return c.ref_id.toLowerCase().includes(q)
            || c.context_window.toLowerCase().includes(q)
            || c.cited_work.toLowerCase().includes(q)
        }
        return true
      })
      .sort((a, b) => {
        let cmp = 0
        if (sortKey === 'confidence') cmp = a.confidence - b.confidence
        else if (sortKey === 'classification') cmp = a.classification.localeCompare(b.classification)
        else cmp = a.ref_id.localeCompare(b.ref_id)
        return sortAsc ? cmp : -cmp
      })
  }, [citations, search, filter, sortKey, sortAsc])

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return <ChevronUp className="w-3 h-3" style={{ color: 'var(--text-faint)' }} />
    return sortAsc
      ? <ChevronUp className="w-3 h-3" style={{ color: 'var(--accent)' }} />
      : <ChevronDown className="w-3 h-3" style={{ color: 'var(--accent)' }} />
  }

  return (
    <div className="space-y-4 animate-slide-up-1">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            className="input-field pl-9 py-2"
            placeholder="Search citations…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1">
          <SlidersHorizontal className="w-3.5 h-3.5 mr-1" style={{ color: 'var(--text-muted)' }} />
          {['all', 'supporting', 'contrasting', 'mentioning'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono transition-all capitalize"
              style={{
                background: filter === f ? 'var(--accent-muted)' : 'transparent',
                color: filter === f ? 'var(--accent)' : 'var(--text-muted)',
                border: `1px solid ${filter === f ? 'var(--accent-border)' : 'transparent'}`,
              }}
            >
              {f}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono ml-auto" style={{ color: 'var(--text-muted)' }}>{filtered.length} results</span>
      </div>

      {/* Table */}
      <div
        className="overflow-x-auto rounded-xl"
        style={{ border: '1px solid var(--border)' }}
      >
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
              {[
                { label: 'Ref', key: 'ref_id' as SortKey, cls: 'w-20' },
                { label: 'Classification', key: 'classification' as SortKey, cls: 'w-36' },
                { label: 'Confidence', key: 'confidence' as SortKey, cls: 'w-32' },
                { label: 'Context', key: null, cls: '' },
              ].map(({ label, key, cls }) => (
                <th
                  key={label}
                  className={`px-4 py-3 text-left text-xs font-mono font-semibold uppercase tracking-wider ${cls} ${key ? 'cursor-pointer select-none' : ''}`}
                  style={{ color: 'var(--text-muted)' }}
                  onClick={() => key && handleSort(key)}
                >
                  <span className="flex items-center gap-1">
                    {label}
                    {key && <SortIcon k={key} />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((c, i) => (
              <>
                <tr
                  key={`${c.ref_id}-${i}`}
                  onClick={() => setExpanded(expanded === c.ref_id + i ? null : c.ref_id + i)}
                  className="cursor-pointer transition-colors"
                  style={{ borderBottom: '1px solid var(--border)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{c.ref_id}</td>
                  <td className="px-4 py-3">
                    <span className={BADGE_CLASSES[c.classification as keyof typeof BADGE_CLASSES]}>
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: DOT_COLORS[c.classification as keyof typeof DOT_COLORS] }}
                      />
                      {c.classification}
                    </span>
                    {c.confidence < 0.65 && (
                      <span className="ml-2 text-xs font-mono" style={{ color: '#facc15', opacity: 0.8 }}>uncertain</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ConfidenceBar value={c.confidence} />
                  </td>
                  <td className="px-4 py-3 text-xs font-body max-w-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {c.context_window}
                  </td>
                </tr>
                {expanded === c.ref_id + i && (
                  <tr key={`${c.ref_id}-${i}-exp`} style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
                    <td colSpan={4} className="px-6 py-5 space-y-4">
                      <div>
                        <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: 'var(--text-faint)' }}>Context Window</p>
                        <p className="text-sm font-body italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          "{c.context_window}"
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: 'var(--text-faint)' }}>Reasoning</p>
                        <p className="text-sm font-body" style={{ color: 'var(--text-secondary)' }}>{c.reasoning}</p>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center font-mono text-sm" style={{ color: 'var(--text-muted)' }}>
                  No citations match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
