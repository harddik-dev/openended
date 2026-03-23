'use client'
import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, MessageSquare } from 'lucide-react'
import { streamChat } from '@/lib/api'

interface Message { role: 'user' | 'assistant'; content: string }
interface Props { sessionId: string; filename: string }

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user'
  const formatted = msg.content.replace(
    /\[Chunk\s+\d+(?:,\s*Chunk\s+\d+)*\]/g,
    (match) => `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono mx-0.5" style="background:rgba(96,165,250,0.12);color:var(--color-mentioning);border:1px solid rgba(96,165,250,0.25)">${match}</span>`
  )

  return (
    <div className={`flex gap-3 animate-slide-up-1 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: isUser ? 'var(--accent-muted)' : 'var(--bg-overlay)', border: '1px solid var(--border)' }}
      >
        {isUser
          ? <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          : <Bot  className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
        }
      </div>
      <div
        className="max-w-[80%] px-4 py-3 rounded-2xl text-sm font-body leading-relaxed"
        style={{
          background: isUser ? 'var(--accent-muted)' : 'var(--bg-elevated)',
          color: 'var(--text-primary)',
          border: `1px solid ${isUser ? 'var(--accent-border)' : 'var(--border)'}`,
          borderTopRightRadius: isUser ? 4 : undefined,
          borderTopLeftRadius: isUser ? undefined : 4,
        }}
      >
        <span dangerouslySetInnerHTML={{ __html: formatted }} />
      </div>
    </div>
  )
}

export default function ChatPanel({ sessionId, filename }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = () => {
    if (!input.trim() || streaming) return
    const userMsg: Message = { role: 'user', content: input.trim() }
    const history = messages.map((m) => ({ role: m.role, content: m.content }))
    setMessages((prev) => [...prev, userMsg, { role: 'assistant', content: '' }])
    setInput('')
    setStreaming(true)

    streamChat(
      sessionId,
      userMsg.content,
      history,
      (token) => {
        setMessages((prev) => {
          const next = [...prev]
          next[next.length - 1] = { ...next[next.length - 1], content: next[next.length - 1].content + token }
          return next
        })
      },
      () => setStreaming(false)
    )
  }

  const STARTERS = [
    'What is the main contribution?',
    'What are the key limitations?',
    'Summarise the methodology.',
    'What datasets were used?',
  ]

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center gap-6 py-8 animate-fade-in">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--accent-muted)', border: '1px solid var(--accent-border)' }}
            >
              <MessageSquare className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            </div>
            <div className="text-center">
              <p className="font-display font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Ask anything about the paper</p>
              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{filename}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-md">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="px-3 py-2.5 rounded-xl text-left text-xs font-body transition-all"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--accent-border)'
                    e.currentTarget.style.color = 'var(--text-primary)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border)'
                    e.currentTarget.style.color = 'var(--text-secondary)'
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)}

        {streaming && messages[messages.length - 1]?.content === '' && (
          <div className="flex gap-3">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--bg-overlay)', border: '1px solid var(--border)' }}
            >
              <Bot className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
            </div>
            <div
              className="px-4 py-3 rounded-2xl"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderTopLeftRadius: 4 }}
            >
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent)' }} />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex gap-3 items-end">
          <textarea
            className="input-field flex-1 resize-none min-h-[44px] max-h-32 py-3 leading-snug"
            placeholder="Ask a question about the paper…"
            value={input}
            rows={1}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
            }}
          />
          <button
            onClick={send}
            disabled={!input.trim() || streaming}
            className="btn-primary h-11 px-4 flex-shrink-0"
          >
            {streaming
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Send className="w-4 h-4" />
            }
          </button>
        </div>
        <p className="text-xs font-mono mt-2 text-center" style={{ color: 'var(--text-faint)' }}>
          Answers grounded in document only · cites chunk sources
        </p>
      </div>
    </div>
  )
}
