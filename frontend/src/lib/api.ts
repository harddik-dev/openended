const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export interface Citation {
  ref_id: string
  cited_work: string
  context_window: string
  classification: 'supporting' | 'contrasting' | 'mentioning'
  confidence: number
  reasoning: string
  page_number: number
}

export interface Summary {
  supporting: number
  contrasting: number
  mentioning: number
}

export interface StatusResponse {
  status: string
  done: number
  total: number
}

export interface CitationsResponse {
  citations: Citation[]
  summary: Summary
  filename: string
}

export async function uploadPDF(file: File): Promise<{ session_id: string }> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE}/api/upload`, { method: 'POST', body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

export async function getStatus(sid: string): Promise<StatusResponse> {
  const res = await fetch(`${BASE}/api/status/${sid}`)
  if (!res.ok) throw new Error('Status check failed')
  return res.json()
}

export async function getCitations(sid: string): Promise<CitationsResponse> {
  const res = await fetch(`${BASE}/api/citations/${sid}`)
  if (!res.ok) throw new Error('Citations fetch failed')
  return res.json()
}

export function streamChat(
  sid: string,
  message: string,
  history: Array<{ role: string; content: string }>,
  onToken: (t: string) => void,
  onDone: () => void
) {
  fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sid, message, history }),
  }).then(async (res) => {
    const reader = res.body!.getReader()
    const dec = new TextDecoder()
    let buf = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      const lines = buf.split('\n')
      buf = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const data = line.slice(6).trim()
        if (data === '[DONE]') { onDone(); return }
        try {
          const parsed = JSON.parse(data)
          if (parsed.token) onToken(parsed.token)
          else if (typeof parsed === 'string') onToken(parsed)
        } catch {
          if (data) onToken(data)
        }
      }
    }
    onDone()
  }).catch(() => onDone())
}
