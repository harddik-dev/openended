'use client'
import { useEffect, useState } from 'react'
import { Loader2, CheckCircle2, FileSearch, Cpu, Database } from 'lucide-react'
import { getStatus } from '@/lib/api'

interface Props {
  sessionId: string
  filename: string
  onComplete: () => void
  onError: () => void
}

const STAGES = [
  { icon: FileSearch, label: 'Extracting text & citations', key: 'extracting' },
  { icon: Cpu,        label: 'Classifying with GPT-4o',    key: 'classifying' },
  { icon: Database,   label: 'Building vector index',       key: 'embedding'   },
]

export default function ProcessingStatus({ sessionId, filename, onComplete, onError }: Props) {
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('processing')
  const [stageIdx, setStageIdx] = useState(0)

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>

    const poll = async () => {
      try {
        const s = await getStatus(sessionId)
        setDone(s.done)
        setTotal(s.total)
        setStatus(s.status)

        if (s.status === 'classifying') setStageIdx(1)
        else if (s.status === 'complete') { setStageIdx(2); clearInterval(timer); onComplete() }
        else if (s.status === 'error')    { clearInterval(timer); onError() }
      } catch {
        clearInterval(timer)
        onError()
      }
    }

    poll()
    timer = setInterval(poll, 2000)
    return () => clearInterval(timer)
  }, [sessionId, onComplete, onError])

  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="glass-card p-8 animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--accent-muted)', border: '1px solid var(--accent-border)' }}
        >
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <p className="font-display font-bold" style={{ color: 'var(--text-primary)' }}>Analysing paper</p>
          <p className="text-sm font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{filename}</p>
        </div>
      </div>

      {/* Stages */}
      <div className="space-y-2">
        {STAGES.map((stage, i) => {
          const Icon = stage.icon
          const isActive = i === stageIdx
          const isDone   = i < stageIdx || status === 'complete'
          return (
            <div
              key={stage.key}
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300"
              style={{
                background: isActive ? 'var(--accent-muted)' : 'transparent',
                border: `1px solid ${isActive ? 'var(--accent-border)' : 'transparent'}`,
                opacity: isDone && !isActive ? 0.5 : 1,
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{
                  background: isDone ? 'rgba(74,222,128,0.1)' : isActive ? 'var(--accent-muted)' : 'var(--bg-overlay)',
                }}
              >
                {isDone
                  ? <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--color-supporting)' }} />
                  : isActive
                    ? <Icon className="w-4 h-4 animate-pulse" style={{ color: 'var(--accent)' }} />
                    : <Icon className="w-4 h-4" style={{ color: 'var(--text-faint)' }} />
                }
              </div>
              <span className="text-sm font-body" style={{ color: isActive ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                {stage.label}
              </span>
              {isActive && total > 0 && (
                <span className="ml-auto text-xs font-mono" style={{ color: 'var(--accent)' }}>
                  {done} / {total}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {/* Progress bar */}
      {total > 0 && (
        <div className="space-y-2">
          <div className="confidence-bar">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${pct}%`, background: 'var(--accent)' }}
            />
          </div>
          <p className="text-xs font-mono text-right" style={{ color: 'var(--text-muted)' }}>{pct}% complete</p>
        </div>
      )}
    </div>
  )
}
