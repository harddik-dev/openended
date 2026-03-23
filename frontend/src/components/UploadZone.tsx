'use client'
import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Loader2, Cpu } from 'lucide-react'
import { toast } from 'sonner'
import { uploadPDF } from '@/lib/api'

interface Props {
  onSessionStart: (sid: string, filename: string) => void
}

export default function UploadZone({ onSessionStart }: Props) {
  const [loading, setLoading] = useState(false)

  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    setLoading(true)
    try {
      const { session_id } = await uploadPDF(file)
      onSessionStart(session_id, file.name)
    } catch (e: any) {
      toast.error(e.message || 'Upload failed')
      setLoading(false)
    }
  }, [onSessionStart])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled: loading,
  })

  return (
    <div
      {...getRootProps()}
      className="relative overflow-hidden rounded-2xl cursor-pointer flex flex-col items-center justify-center gap-5 p-14 text-center transition-all duration-300 group select-none"
      style={{
        border: `2px dashed ${isDragActive ? 'var(--accent)' : 'var(--border-strong)'}`,
        background: isDragActive ? 'var(--accent-muted)' : 'var(--bg-elevated)',
        transform: isDragActive ? 'scale(1.01)' : 'scale(1)',
      }}
    >
      {/* Ambient glow */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{ opacity: isDragActive ? 0.4 : 0.12 }}
      >
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 blur-3xl"
          style={{ background: 'var(--accent)' }}
        />
      </div>

      <input {...getInputProps()} />

      {loading ? (
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <Loader2 className="w-10 h-10 animate-spin" style={{ color: 'var(--accent)' }} />
          <p className="font-display font-semibold text-sm" style={{ color: 'var(--text-secondary)' }}>Uploading & extracting text…</p>
        </div>
      ) : (
        <>
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 group-hover:scale-110"
            style={{
              background: isDragActive ? 'var(--accent-muted)' : 'var(--bg-overlay)',
              border: `1px solid ${isDragActive ? 'var(--accent-border)' : 'var(--border-strong)'}`,
            }}
          >
            {isDragActive
              ? <FileText className="w-7 h-7" style={{ color: 'var(--accent)' }} />
              : <Upload className="w-7 h-7 transition-colors" style={{ color: 'var(--text-muted)' }} />
            }
          </div>

          <div>
            <p className="font-display font-black text-xl mb-1.5" style={{ color: 'var(--text-primary)' }}>
              {isDragActive ? 'Drop it here' : 'Drop your paper here'}
            </p>
            <p className="text-sm font-body" style={{ color: 'var(--text-muted)' }}>
              PDF only · max 20 MB · arXiv papers work best
            </p>
          </div>

          <div
            className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono"
            style={{
              background: 'var(--accent-muted)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <Cpu className="w-3.5 h-3.5" />
            GPT-4o citation intelligence + RAG chat
          </div>
        </>
      )}
    </div>
  )
}
