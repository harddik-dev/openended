'use client'
import { useState, useCallback, useEffect } from 'react'
import { FileText, MessageSquare, BarChart2, RefreshCw, Sparkles, Sun, Moon, Zap, BookOpen, Brain } from 'lucide-react'
import { toast } from 'sonner'
import UploadZone from '@/components/UploadZone'
import ProcessingStatus from '@/components/ProcessingStatus'
import DonutChart from '@/components/DonutChart'
import CitationTable from '@/components/CitationTable'
import ChatPanel from '@/components/ChatPanel'
import { getCitations, CitationsResponse } from '@/lib/api'

type Stage = 'idle' | 'processing' | 'done'
type Tab   = 'citations' | 'chat'

function ThemeToggle() {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    const stored = localStorage.getItem('theme')
    const isDark = stored !== 'light'
    setDark(isDark)
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.classList.toggle('light', !isDark)
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
  }

  return (
    <button
      onClick={toggle}
      className="btn-ghost w-9 h-9 flex items-center justify-center rounded-xl"
      aria-label="Toggle theme"
    >
      {dark
        ? <Sun className="w-4 h-4" />
        : <Moon className="w-4 h-4" />
      }
    </button>
  )
}

export default function Home() {
  const [stage,   setStage]   = useState<Stage>('idle')
  const [tab,     setTab]     = useState<Tab>('citations')
  const [sid,     setSid]     = useState('')
  const [fname,   setFname]   = useState('')
  const [data,    setData]    = useState<CitationsResponse | null>(null)

  const onSessionStart = useCallback((sessionId: string, filename: string) => {
    setSid(sessionId)
    setFname(filename)
    setStage('processing')
  }, [])

  const onComplete = useCallback(async () => {
    try {
      const result = await getCitations(sid)
      setData(result)
      setStage('done')
      toast.success(`Classified ${result.citations.length} citations`, {
        description: `${result.summary.supporting} supporting · ${result.summary.contrasting} contrasting · ${result.summary.mentioning} mentioning`,
      })
    } catch {
      toast.error('Failed to load citation results')
    }
  }, [sid])

  const onError = useCallback(() => {
    toast.error('Processing failed. Check the backend logs.')
    setStage('idle')
  }, [])

  const reset = () => {
    setStage('idle')
    setSid('')
    setFname('')
    setData(null)
    setTab('citations')
  }

  return (
    <div className="min-h-screen flex flex-col bg-base">

      {/* ── Navbar ── */}
      <nav
        className="sticky top-0 z-50 backdrop-blur-md"
        style={{
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--accent-muted)', border: '1px solid var(--accent-border)' }}
            >
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            </div>
            <span className="font-display font-extrabold text-base tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Scite<span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>-Mini</span>
            </span>
            
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {stage === 'done' && (
              <button onClick={reset} className="btn-ghost text-xs gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" />
                New paper
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* ── Main ── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10">

        {/* ─── IDLE: hero + upload ─── */}
        {stage === 'idle' && (
          <div className="max-w-2xl mx-auto space-y-10 animate-fade-in">
            {/* Hero */}
            <div className="text-center space-y-5 pt-10">
              <div
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono"
                style={{
                  background: 'var(--accent-muted)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent)',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                GPT-4o citation intelligence
              </div>

              <h1 className="font-display font-black text-5xl sm:text-6xl leading-[1.05] tracking-tight" style={{ color: 'var(--text-primary)' }}>
                How does your paper
                <br />
                <span style={{ color: 'var(--accent)' }}>use its citations?</span>
              </h1>

              <p className="font-body text-lg max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Upload any scientific PDF. Scite-Mini classifies every citation as{' '}
                <span style={{ color: 'var(--color-supporting)' }}>supporting</span>,{' '}
                <span style={{ color: 'var(--color-contrasting)' }}>contrasting</span>, or{' '}
                <span style={{ color: 'var(--color-mentioning)' }}>mentioning</span>{' '}
                — then lets you chat with the paper.
              </p>
            </div>

            <UploadZone onSessionStart={onSessionStart} />

            {/* Feature grid */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { icon: BarChart2,    label: 'Citation Analytics', desc: 'Visual breakdown of citation intent' },
                { icon: BookOpen,     label: 'PDF Intelligence',   desc: 'Extract every in-text reference' },
                { icon: Brain,        label: 'RAG Chat',           desc: 'Ask questions, get grounded answers' },
              ].map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="glass-card p-5 text-center space-y-3 hover:scale-[1.02] transition-transform duration-200"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto"
                    style={{ background: 'var(--accent-muted)', border: '1px solid var(--accent-border)' }}
                  >
                    <Icon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                  </div>
                  <p className="font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{label}</p>
                  <p className="text-xs font-body" style={{ color: 'var(--text-muted)' }}>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── PROCESSING ─── */}
        {stage === 'processing' && (
          <div className="max-w-lg mx-auto pt-16">
            <ProcessingStatus
              sessionId={sid}
              filename={fname}
              onComplete={onComplete}
              onError={onError}
            />
          </div>
        )}

        {/* ─── DONE ─── */}
        {stage === 'done' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 animate-fade-in">

            {/* ── Sidebar ── */}
            <aside className="space-y-4">
              {/* File info */}
              <div className="glass-card p-5">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--accent-muted)', border: '1px solid var(--accent-border)' }}
                  >
                    <FileText className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>{fname}</p>
                    <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{data.citations.length} citations found</p>
                  </div>
                </div>
              </div>

              {/* Donut chart */}
              <div className="glass-card p-5">
                <p className="font-display font-bold text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>Citation Breakdown</p>
                <DonutChart summary={data.summary} />
              </div>

              {/* Quick stats */}
              <div className="glass-card p-5 space-y-3">
                <p className="font-display font-bold text-sm" style={{ color: 'var(--text-secondary)' }}>Quick Stats</p>
                {data.summary.contrasting > 0 && (
                  <div
                    className="p-3 rounded-xl"
                    style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}
                  >
                    <p className="text-xs font-mono" style={{ color: 'var(--color-contrasting)' }}>
                      {data.summary.contrasting} contrasting citations
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      This paper actively challenges prior work.
                    </p>
                  </div>
                )}
                {data.summary.supporting > data.summary.mentioning && (
                  <div
                    className="p-3 rounded-xl"
                    style={{ background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)' }}
                  >
                    <p className="text-xs font-mono" style={{ color: 'var(--color-supporting)' }}>
                      Majority supporting citations
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Builds on and confirms existing work.
                    </p>
                  </div>
                )}
                <div className="text-xs font-mono" style={{ color: 'var(--text-faint)' }}>
                  Session: {sid.slice(0, 8)}…
                </div>
              </div>
            </aside>

            {/* ── Main content ── */}
            <div className="min-h-0 flex flex-col">
              {/* Tabs */}
              <div
                className="flex items-center gap-1 mb-5 pb-0"
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                {[
                  { key: 'citations', label: 'Citation Table', icon: BarChart2 },
                  { key: 'chat',      label: 'RAG Chat',       icon: MessageSquare },
                ].map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => setTab(key as Tab)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm font-display font-semibold transition-all duration-200 relative"
                    style={{
                      color: tab === key ? 'var(--accent)' : 'var(--text-muted)',
                      borderBottom: tab === key ? '2px solid var(--accent)' : '2px solid transparent',
                      marginBottom: '-1px',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'citations' && <CitationTable citations={data.citations} />}

              {tab === 'chat' && (
                <div
                  className="glass-card flex-1 flex flex-col overflow-hidden"
                  style={{ minHeight: 520 }}
                >
                  <div
                    className="px-5 py-4 flex items-center gap-3"
                    style={{ borderBottom: '1px solid var(--border)' }}
                  >
                    <MessageSquare className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <span className="font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Research Assistant</span>
                    <span className="ml-auto text-xs font-mono" style={{ color: 'var(--text-muted)' }}>document-grounded</span>
                  </div>
                  <div className="flex-1 min-h-0 flex flex-col">
                    <ChatPanel sessionId={sid} filename={fname} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer style={{ borderTop: '1px solid var(--border)' }} className="py-5 mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs font-mono" style={{ color: 'var(--text-faint)' }}>
          <div className="flex items-center gap-2">
            <Zap className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            <span>Scite-Mini · University Lab Sprint</span>
          </div>
          <span>GPT-4o · ChromaDB · FastAPI · Next.js</span>
        </div>
      </footer>
    </div>
  )
}
