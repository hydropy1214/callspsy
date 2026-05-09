'use client'

import { useState, useCallback, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, FileAudio, Play, Pause, Trash2, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import { api } from '@/lib/api'
import { toast } from 'sonner'
import { formatDuration, formatFileSize, timeAgo } from '@/lib/utils'
import { cn } from '@/lib/utils'

function WaveformBars({ playing, bars = 40 }: { playing: boolean; bars?: number }) {
  return (
    <div className="flex items-center h-full gap-px px-2">
      {Array.from({ length: bars }, (_, i) => {
        const base = 20 + Math.sin(i * 0.52) * 14 + Math.cos(i * 0.31) * 9
        return (
          <div
            key={i}
            className={cn(
              'w-1 rounded-full flex-shrink-0 transition-all',
              playing ? 'bg-brand-400' : 'bg-brand-500/35',
            )}
            style={{
              height: `${base}%`,
              animationDelay: `${(i * 47) % 300}ms`,
              animation: playing ? `wave ${200 + (i % 5) * 60}ms ease-in-out ${(i * 37) % 200}ms infinite alternate` : 'none',
            }}
          />
        )
      })}
      <style>{`
        @keyframes wave {
          from { transform: scaleY(0.6); }
          to   { transform: scaleY(1.4); }
        }
      `}</style>
    </div>
  )
}

interface UploadItem {
  id: string
  name: string
  progress: number
  status: 'uploading' | 'done' | 'error'
  error?: string
}

export default function AudioFilesPage() {
  const [playingId, setPlayingId] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const qc = useQueryClient()

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['audio-files'],
    queryFn: () => api.get('/audio-files').then(r => r.data),
    refetchInterval: 4000,
  })

  const uploadFile = useCallback(async (file: File) => {
    const uid = `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`
    setUploads(prev => [...prev, { id: uid, name: file.name, progress: 0, status: 'uploading' }])

    const form = new FormData()
    form.append('file', file)
    form.append('name', file.name.replace(/\.[^.]+$/, ''))

    try {
      await api.post('/audio-files/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          const pct = evt.total ? Math.round((evt.loaded / evt.total) * 100) : 0
          setUploads(prev => prev.map(u => u.id === uid ? { ...u, progress: pct } : u))
        },
      })
      setUploads(prev => prev.map(u => u.id === uid ? { ...u, status: 'done', progress: 100 } : u))
      qc.invalidateQueries({ queryKey: ['audio-files'] })
      toast.success(`${file.name} uploaded successfully`)
      setTimeout(() => setUploads(prev => prev.filter(u => u.id !== uid)), 3000)
    } catch (e: any) {
      const msg = e.response?.data?.message || 'Upload failed'
      setUploads(prev => prev.map(u => u.id === uid ? { ...u, status: 'error', error: msg } : u))
      toast.error(msg)
      setTimeout(() => setUploads(prev => prev.filter(u => u.id !== uid)), 5000)
    }
  }, [qc])

  const onDrop = useCallback((accepted: File[]) => {
    accepted.forEach(uploadFile)
  }, [uploadFile])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'audio/mpeg': ['.mp3'], 'audio/wav': ['.wav'], 'audio/wave': ['.wav'] },
    maxSize: 50 * 1024 * 1024,
    onDropRejected: (files) => {
      files.forEach(({ file, errors }) => {
        const reason = errors[0]?.code === 'file-too-large' ? 'File exceeds 50 MB limit' : 'Invalid file type (MP3 or WAV only)'
        toast.error(`${file.name}: ${reason}`)
      })
    },
  })

  const togglePlay = useCallback((file: any) => {
    const streamUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/audio-files/${file.id}/stream`
    const token = JSON.parse(localStorage.getItem('voxora-auth') || '{}')?.state?.accessToken

    if (playingId === file.id) {
      audioRef.current?.pause()
      setPlayingId(null)
      return
    }

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }

    const audio = new Audio()
    if (token) audio.setAttribute('data-token', token)

    // Fetch with auth header then play as object URL
    fetch(streamUrl, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob)
        audio.src = url
        audio.addEventListener('ended', () => { setPlayingId(null); URL.revokeObjectURL(url) })
        audio.addEventListener('error', () => { toast.error('Cannot play audio'); setPlayingId(null) })
        audio.play()
        audioRef.current = audio
        setPlayingId(file.id)
      })
      .catch(() => toast.error('Cannot load audio'))
  }, [playingId])

  const deleteFile = useCallback(async (id: string, name: string) => {
    try {
      await api.delete(`/audio-files/${id}`)
      qc.invalidateQueries({ queryKey: ['audio-files'] })
      if (playingId === id) { audioRef.current?.pause(); setPlayingId(null) }
      toast.success(`${name} deleted`)
    } catch {
      toast.error('Failed to delete file')
    }
  }, [qc, playingId])

  const isUploading = uploads.some(u => u.status === 'uploading')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audio Files</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Upload MP3 or WAV files to use in broadcast campaigns
        </p>
      </div>

      {/* Upload zone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all select-none',
          isDragActive
            ? 'border-brand-500 bg-brand-500/10 scale-[1.01]'
            : isUploading
            ? 'border-brand-500/50 bg-brand-500/5'
            : 'border-border hover:border-brand-500/50 hover:bg-accent/30',
        )}
      >
        <input {...getInputProps()} />
        {isUploading ? (
          <Loader2 className="h-10 w-10 mx-auto mb-3 text-brand-400 animate-spin" />
        ) : isDragActive ? (
          <div className="h-10 w-10 mx-auto mb-3 rounded-full bg-brand-500/20 flex items-center justify-center">
            <Upload className="h-5 w-5 text-brand-400" />
          </div>
        ) : (
          <div className="h-10 w-10 mx-auto mb-3 rounded-full bg-muted flex items-center justify-center">
            <Upload className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
        <p className="font-medium mb-1">
          {isDragActive ? 'Release to upload' : isUploading ? 'Uploading…' : 'Drop audio here, or click to browse'}
        </p>
        <p className="text-xs text-muted-foreground">MP3 or WAV · Max 50 MB · Multiple files supported</p>
      </div>

      {/* Upload progress items */}
      {uploads.length > 0 && (
        <div className="space-y-2">
          {uploads.map(u => (
            <div key={u.id} className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-4">
              <FileAudio className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-sm font-medium truncate">{u.name}</p>
                  <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">
                    {u.status === 'uploading' ? `${u.progress}%` : u.status === 'done' ? 'Done' : 'Failed'}
                  </span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      u.status === 'done' ? 'bg-green-500' : u.status === 'error' ? 'bg-red-500' : 'gradient-brand',
                    )}
                    style={{ width: `${u.progress}%` }}
                  />
                </div>
              </div>
              {u.status === 'done' && <CheckCircle className="h-4 w-4 text-green-400 flex-shrink-0" />}
              {u.status === 'error' && <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0" />}
            </div>
          ))}
        </div>
      )}

      {/* Files grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : files.length === 0 && uploads.length === 0 ? (
        <div className="text-center py-20">
          <div className="h-16 w-16 mx-auto mb-4 rounded-2xl bg-card border border-border flex items-center justify-center">
            <FileAudio className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <p className="font-semibold text-lg mb-1">No audio files yet</p>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto">
            Upload MP3 or WAV files to play to contacts when they answer your campaign calls.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {files.map((file: any) => {
            const isPlaying = playingId === file.id
            const isReady = file.status === 'READY'
            return (
              <div
                key={file.id}
                className={cn(
                  'bg-card border rounded-xl p-4 transition-all',
                  isPlaying
                    ? 'border-brand-500/60 shadow-lg shadow-brand-500/10'
                    : 'border-border hover:border-brand-500/30',
                )}
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    'h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors',
                    isPlaying ? 'bg-brand-500/30' : 'bg-brand-500/10',
                  )}>
                    <FileAudio className={cn('h-5 w-5', isPlaying ? 'text-brand-300' : 'text-brand-400')} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-sm truncate">{file.name}</p>
                      <span className={cn(
                        'text-xs px-1.5 py-0.5 rounded-full border flex-shrink-0 font-medium',
                        file.status === 'READY'
                          ? 'text-green-400 border-green-500/20 bg-green-500/10'
                          : file.status === 'PROCESSING'
                          ? 'text-yellow-400 border-yellow-500/20 bg-yellow-500/10'
                          : 'text-red-400 border-red-500/20 bg-red-500/10',
                      )}>
                        {file.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {file.format && <span>{file.format.toUpperCase()}</span>}
                      {file.format && file.duration != null && <span>·</span>}
                      {file.duration != null && <span>{formatDuration(file.duration)}</span>}
                      {file.size && <><span>·</span><span>{formatFileSize(file.size)}</span></>}
                    </div>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">{timeAgo(file.createdAt)}</p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {isReady && (
                      <button
                        onClick={() => togglePlay(file)}
                        className={cn(
                          'p-2 rounded-lg border transition-all',
                          isPlaying
                            ? 'border-brand-500/50 bg-brand-500/10 text-brand-400'
                            : 'border-border hover:bg-accent',
                        )}
                        title={isPlaying ? 'Pause' : 'Play'}
                      >
                        {isPlaying
                          ? <Pause className="h-4 w-4" />
                          : <Play className="h-4 w-4" />
                        }
                      </button>
                    )}
                    <button
                      onClick={() => deleteFile(file.id, file.name)}
                      className="p-2 rounded-lg border border-border hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-400 transition-all"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Animated waveform */}
                {isReady && (
                  <div className="mt-3 h-10 bg-muted/50 rounded-lg overflow-hidden">
                    <WaveformBars playing={isPlaying} />
                  </div>
                )}
                {file.status === 'PROCESSING' && (
                  <div className="mt-3 h-10 bg-muted/50 rounded-lg overflow-hidden flex items-center justify-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Processing audio…</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
