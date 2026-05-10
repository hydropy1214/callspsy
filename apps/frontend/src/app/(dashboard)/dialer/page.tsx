'use client'

import {
  useState, useEffect, useRef, useCallback, Suspense,
} from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Phone, PhoneOff, PhoneCall, PhoneMissed, PhoneIncoming,
  Mic, MicOff, Volume2, VolumeX, Delete, Clock,
  CheckCircle2, XCircle, Loader2, Search, RefreshCw,
  Wifi, WifiOff, AlertTriangle, Settings2, Radio,
  Zap, ChevronDown, Info, Activity, AudioLines,
  X, BarChart, ArrowRight, Crown,
} from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import { io, Socket } from 'socket.io-client'
import Link from 'next/link'

// ── Types ────────────────────────────────────────────────────────────────────

type CallStatus = 'INITIATING' | 'RINGING' | 'ANSWERED' | 'COMPLETED' | 'FAILED' | 'BUSY' | 'NO_ANSWER'

interface ActiveCall {
  id: string
  destination: string
  callerIdNumber: string
  callerIdName: string
  sipAccountName: string
  status: CallStatus
  duration: number
  startedAt: string
  answeredAt?: string
}

interface CallLog {
  id: string
  callId: string
  destination: string
  callerIdNumber: string
  sipAccountName: string
  sipAccountServer?: string
  sipAccountCallerIdDefault?: string
  status: CallStatus
  duration: number
  startedAt: string
  answeredAt?: string
  endedAt?: string
  notes?: string
  amdResult?: string | null
  voicemailDropStatus?: string | null
}

// ── AMD label map ─────────────────────────────────────────────────────────────

const AMD_LABELS: Record<string, { label: string; color: string; bg: string; tip: string }> = {
  HUMAN:    { label: 'Human Answered',        color: 'text-green-400',  bg: 'bg-green-500/10 border-green-500/20',   tip: 'A live human picked up the call.' },
  MACHINE:  { label: 'Voicemail / Machine',   color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20', tip: 'An answering machine or voicemail was detected.' },
  NOTSURE:  { label: 'Unknown / Unconfirmed', color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20',     tip: 'AMD could not confidently classify the answer.' },
  SILENCE:  { label: 'No Speech Detected',   color: 'text-gray-400',   bg: 'bg-gray-500/10 border-gray-500/20',     tip: 'Call was answered but no audio was detected.' },
  FAX:      { label: 'Fax Detected',         color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', tip: 'A fax machine tone was detected at answer.' },
}

const VOICEMAIL_LABELS: Record<string, { label: string; color: string }> = {
  DROPPED:        { label: 'Voicemail Dropped', color: 'text-green-400' },
  NOT_DROPPED:    { label: 'Not Dropped',        color: 'text-yellow-400' },
  NOT_APPLICABLE: { label: '—',                  color: 'text-muted-foreground' },
  FAILED:         { label: 'Drop Failed',        color: 'text-red-400' },
}

function AmdBadge({ result }: { result?: string | null }) {
  if (!result) return <span className="text-xs text-muted-foreground">—</span>
  const m = AMD_LABELS[result] ?? { label: result, color: 'text-muted-foreground', bg: '', tip: '' }
  return (
    <span title={m.tip} className={cn(
      'inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-full border cursor-help',
      m.bg, m.color,
    )}>
      {m.label}
    </span>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const KEYPAD = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['*', '0', '#'],
]

const KEYPAD_SUB: Record<string, string> = {
  '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL',
  '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ', '0': '+',
}

function formatDuration(s: number) {
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function statusLabel(s: CallStatus) {
  return { INITIATING: 'Initiating…', RINGING: 'Ringing…', ANSWERED: 'Connected', COMPLETED: 'Completed', FAILED: 'Failed', BUSY: 'Busy', NO_ANSWER: 'No Answer' }[s] ?? s
}

function statusColor(s: CallStatus) {
  if (s === 'COMPLETED' || s === 'ANSWERED') return 'text-green-400'
  if (s === 'FAILED' || s === 'BUSY') return 'text-red-400'
  if (s === 'NO_ANSWER') return 'text-yellow-400'
  return 'text-brand-400'
}

function validateCallerID(v: string) {
  if (!v) return null
  const digits = v.replace(/[\s\-()+]/g, '')
  if (!/^\d{7,15}$/.test(digits)) return 'Caller ID must be 7–15 digits (e.g. +12025551234)'
  return null
}

// ── Audio Test Modal ──────────────────────────────────────────────────────────

function AudioTestModal({ onClose }: { onClose: () => void }) {
  const [perm, setPerm]             = useState<'idle'|'granted'|'denied'|'checking'>('idle')
  const [inputDevices, setInput]    = useState<MediaDeviceInfo[]>([])
  const [outputDevices, setOutput]  = useState<MediaDeviceInfo[]>([])
  const [selInput, setSelInput]     = useState('')
  const [selOutput, setSelOutput]   = useState('')
  const [level, setLevel]           = useState(0)
  const [volume, setVolume]         = useState(80)
  const [muted, setMuted]           = useState(false)
  const [playingTest, setPlaying]   = useState(false)
  const [error, setError]           = useState('')

  const streamRef  = useRef<MediaStream | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animRef    = useRef<number>(0)
  const audioCtxRef = useRef<AudioContext | null>(null)

  const stopMic = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    cancelAnimationFrame(animRef.current)
    setLevel(0)
  }, [])

  const startMic = useCallback(async (deviceId?: string) => {
    stopMic()
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      })
      streamRef.current = stream
      const ctx = new AudioContext()
      audioCtxRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      analyserRef.current = analyser

      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        analyser.getByteFrequencyData(data)
        const avg = data.reduce((a, b) => a + b, 0) / data.length
        setLevel(Math.min(100, avg * 2.5))
        animRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch (e: any) {
      const msg = e.name === 'NotAllowedError'
        ? 'Microphone permission denied. Allow access in your browser settings.'
        : e.name === 'NotFoundError'
        ? 'No microphone found. Connect a microphone and try again.'
        : `Microphone error: ${e.message}`
      setError(msg)
    }
  }, [stopMic])

  const requestPermission = useCallback(async () => {
    setPerm('checking')
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop())
      setPerm('granted')

      const devices = await navigator.mediaDevices.enumerateDevices()
      setInput(devices.filter(d => d.kind === 'audioinput'))
      setOutput(devices.filter(d => d.kind === 'audiooutput'))
    } catch (e: any) {
      setPerm('denied')
      setError(e.name === 'NotAllowedError'
        ? 'Permission denied. Click the lock icon in your browser address bar to allow microphone access.'
        : `Cannot access audio: ${e.message}`)
    }
  }, [])

  const playSpeakerTest = useCallback(async () => {
    setPlaying(true)
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      gain.gain.value = (volume / 100) * 0.5
      osc.frequency.setValueAtTime(440, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.5)
      osc.start()
      osc.stop(ctx.currentTime + 1)
      osc.onended = () => { ctx.close(); setPlaying(false) }
    } catch {
      setPlaying(false)
      setError('Speaker test failed — no audio output device found.')
    }
  }, [volume])

  useEffect(() => {
    return () => { stopMic(); cancelAnimationFrame(animRef.current) }
  }, [stopMic])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-[#0d0d14] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <AudioLines className="h-4 w-4 text-brand-400" />
            <h2 className="font-semibold text-sm">Audio Device Test</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Permission */}
          {perm === 'idle' && (
            <div className="text-center py-4">
              <Mic className="h-10 w-10 text-brand-400 mx-auto mb-3 opacity-80" />
              <p className="text-sm font-medium mb-1">Check your audio devices</p>
              <p className="text-xs text-muted-foreground mb-4">
                Test your microphone and speakers before making calls.<br />
                Your browser will ask for microphone permission.
              </p>
              <button onClick={requestPermission}
                className="px-5 py-2 gradient-brand text-white text-sm font-medium rounded-xl hover:opacity-90 transition-all">
                Check Audio Permissions
              </button>
            </div>
          )}

          {perm === 'checking' && (
            <div className="text-center py-6">
              <Loader2 className="h-8 w-8 animate-spin text-brand-400 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Checking permissions…</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
              <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {perm === 'granted' && (
            <>
              {/* Microphone */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <Mic className="h-3.5 w-3.5" /> Microphone
                </label>
                {inputDevices.length > 0 && (
                  <select value={selInput} onChange={e => { setSelInput(e.target.value); startMic(e.target.value) }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs">
                    <option value="">System default</option>
                    {inputDevices.map(d => (
                      <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${d.deviceId.slice(0,8)}`}</option>
                    ))}
                  </select>
                )}
                <div className="flex gap-2">
                  {!streamRef.current ? (
                    <button onClick={() => startMic(selInput || undefined)}
                      className="text-xs px-3 py-1.5 border border-brand-500/30 text-brand-400 rounded-lg hover:bg-brand-500/10 transition-all flex items-center gap-1.5">
                      <Mic className="h-3.5 w-3.5" /> Start Mic Test
                    </button>
                  ) : (
                    <button onClick={stopMic}
                      className="text-xs px-3 py-1.5 border border-red-500/30 text-red-400 rounded-lg hover:bg-red-500/10 transition-all flex items-center gap-1.5">
                      <MicOff className="h-3.5 w-3.5" /> Stop
                    </button>
                  )}
                  {streamRef.current && (
                    <button onClick={() => setMuted(m => !m)}
                      className={cn('text-xs px-3 py-1.5 border rounded-lg transition-all flex items-center gap-1.5',
                        muted ? 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10' : 'border-border text-muted-foreground hover:bg-accent')}>
                      {muted ? <><MicOff className="h-3.5 w-3.5" /> Muted</> : <><Mic className="h-3.5 w-3.5" /> Mute</>}
                    </button>
                  )}
                </div>
                {/* Level meter */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Mic Level</span>
                    <span>{streamRef.current ? (muted ? 'Muted' : level > 5 ? 'Detecting audio' : 'Speak into your mic') : 'Not active'}</span>
                  </div>
                  <div className="h-2 bg-muted/40 rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all duration-100', level > 60 ? 'bg-red-400' : level > 30 ? 'bg-green-400' : 'bg-brand-400')}
                      style={{ width: `${muted ? 0 : level}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Speaker */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <Volume2 className="h-3.5 w-3.5" /> Speaker / Output
                </label>
                {outputDevices.length > 0 && (
                  <select value={selOutput} onChange={e => setSelOutput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs">
                    <option value="">System default</option>
                    {outputDevices.map(d => (
                      <option key={d.deviceId} value={d.deviceId}>{d.label || `Speaker ${d.deviceId.slice(0,8)}`}</option>
                    ))}
                  </select>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Volume</span>
                    <span>{volume}%</span>
                  </div>
                  <input type="range" min={0} max={100} value={volume} onChange={e => setVolume(+e.target.value)}
                    className="w-full accent-brand-500" />
                </div>
                <button onClick={playSpeakerTest} disabled={playingTest}
                  className="text-xs px-3 py-1.5 border border-green-500/30 text-green-400 rounded-lg hover:bg-green-500/10 transition-all flex items-center gap-1.5 disabled:opacity-50">
                  {playingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {playingTest ? 'Playing…' : 'Play Test Tone'}
                </button>
              </div>

              <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-300 text-[11px]">
                <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>For SIP calls, audio is routed through your SIP provider — not the browser. This test verifies your browser audio devices are available for future WebRTC features.</span>
              </div>
            </>
          )}

          {perm === 'denied' && !error && (
            <div className="text-center py-4">
              <MicOff className="h-10 w-10 text-red-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-red-300 mb-2">Microphone access denied</p>
              <p className="text-xs text-muted-foreground">
                Click the camera/mic icon in your browser&apos;s address bar and allow access, then reload this modal.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Concurrency Widget ─────────────────────────────────────────────────────────

function ConcurrencyWidget({ concurrency, selectedSipId }: { concurrency: any; selectedSipId: string }) {
  if (!concurrency) return null
  const selSip = concurrency.sipAccounts?.find((a: any) => a.id === selectedSipId)
  const planMax = concurrency.planConcurrencyLimit
  const active  = concurrency.activeCalls ?? 0
  const avail   = planMax !== null ? Math.max(0, planMax - active) : null
  const pct     = planMax ? Math.min(100, (active / planMax) * 100) : 0
  const atLimit = planMax !== null && active >= planMax

  return (
    <div className={cn(
      'rounded-xl border p-3 space-y-2 text-xs',
      atLimit ? 'bg-red-500/10 border-red-500/20' : 'bg-card border-border',
    )}>
      <div className="flex items-center justify-between">
        <span className="font-semibold flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-brand-400" />
          SIP Concurrency
        </span>
        {atLimit && <span className="text-red-400 text-[10px] font-medium">LIMIT REACHED</span>}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div className="bg-muted/30 rounded-lg p-1.5 text-center">
          <p className="font-bold text-sm">{planMax ?? '—'}</p>
          <p className="text-muted-foreground text-[9px]">Plan limit</p>
        </div>
        <div className={cn('rounded-lg p-1.5 text-center', active > 0 ? 'bg-green-500/15' : 'bg-muted/30')}>
          <p className={cn('font-bold text-sm', active > 0 ? 'text-green-400' : '')}>{active}</p>
          <p className="text-muted-foreground text-[9px]">Active now</p>
        </div>
        <div className={cn('rounded-lg p-1.5 text-center', atLimit ? 'bg-red-500/15' : 'bg-muted/30')}>
          <p className={cn('font-bold text-sm', atLimit ? 'text-red-400' : 'text-green-400')}>{avail ?? '∞'}</p>
          <p className="text-muted-foreground text-[9px]">Available</p>
        </div>
      </div>

      {planMax && (
        <div className="h-1.5 bg-muted/40 rounded-full overflow-hidden">
          <div className={cn('h-full rounded-full transition-all', atLimit ? 'bg-red-400' : pct > 70 ? 'bg-yellow-400' : 'bg-green-400')}
            style={{ width: `${pct}%` }} />
        </div>
      )}

      {selSip && (
        <div className="pt-1 border-t border-border/40 space-y-0.5 text-muted-foreground">
          <p className="flex justify-between">
            <span>SIP line:</span>
            <span className="text-foreground font-medium">{selSip.name}</span>
          </p>
          <p className="flex justify-between">
            <span>Line channels:</span>
            <span className={cn('font-medium', selSip.maxChannels ? 'text-foreground' : 'text-yellow-400')}>
              {selSip.maxChannels ?? 'Unknown'}
            </span>
          </p>
          {!selSip.maxChannels && (
            <p className="text-yellow-400/80 text-[9px] leading-relaxed">
              Provider limit unknown — set max channels in SIP settings to prevent rejected calls.
            </p>
          )}
        </div>
      )}

      {atLimit && (
        <div className="flex items-center gap-1.5 text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
          <p className="leading-snug">Concurrency limit reached. Wait for active calls to finish or{' '}
            <Link href="/billing" className="underline hover:text-red-200">upgrade your plan</Link>.
          </p>
        </div>
      )}
    </div>
  )
}

// ── Main Dialer Page ──────────────────────────────────────────────────────────

export default function DialerPage() {
  const qc = useQueryClient()
  const accessToken = useAuthStore(s => s.accessToken)

  const [number, setNumber]             = useState('')
  const [selectedSip, setSelectedSip]   = useState('')
  const [activeCall, setActiveCall]     = useState<ActiveCall | null>(null)
  const [callTimer, setCallTimer]       = useState(0)
  const [muted, setMuted]               = useState(false)
  const [volume, setVolume]             = useState(80)
  const [searchLog, setSearchLog]       = useState('')
  const [callerIdNum, setCallerIdNum]   = useState('')
  const [callNote, setCallNote]         = useState('')
  const [showAudioTest, setAudioTest]   = useState(false)
  const [callerIdError, setCallerIdError] = useState<string | null>(null)
  const [amdResult, setAmdResult]       = useState<string | null>(null)

  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null)
  const socketRef = useRef<Socket | null>(null)

  // ── Queries ───────────────────────────────────────────────────────────────

  const { data: sipRaw = [] } = useQuery({
    queryKey: ['sip-accounts'],
    queryFn: () => api.get('/sip-accounts').then(r => r.data?.data ?? r.data ?? []),
    refetchInterval: 30_000,
  })
  const sipAccounts: any[] = Array.isArray(sipRaw) ? sipRaw : []
  const registeredSips = sipAccounts.filter((s: any) => s.status === 'REGISTERED' || s.liveStatus === 'REGISTERED')
  const selectedSipObj = sipAccounts.find((s: any) => s.id === selectedSip)

  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['dialer', 'stats'],
    queryFn: () => api.get('/dialer/stats').then(r => r.data),
    refetchInterval: 60_000,
  })

  const { data: history = [], refetch: refetchHistory } = useQuery<CallLog[]>({
    queryKey: ['dialer', 'history'],
    queryFn: () => api.get('/dialer/history?limit=100').then(r => r.data),
  })

  const { data: concurrency, refetch: refetchConcurrency } = useQuery({
    queryKey: ['dialer', 'concurrency'],
    queryFn: () => api.get('/dialer/concurrency').then(r => r.data).catch(() => null),
    refetchInterval: 5_000,
  })

  // ── WebSocket ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!accessToken) return
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001'
    const socket = io(wsUrl, { auth: { token: accessToken }, transports: ['websocket', 'polling'] })
    socketRef.current = socket

    socket.on('dialer:call_update', (call: ActiveCall) => {
      if (['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER'].includes(call.status)) {
        setActiveCall(null)
        setAmdResult(null)
        clearInterval(timerRef.current!)
        setCallTimer(0)
        qc.invalidateQueries({ queryKey: ['dialer'] })
        toast.info(call.status === 'COMPLETED' ? `Call ended — ${formatDuration(call.duration)}` : statusLabel(call.status))
      } else {
        setActiveCall(call)
      }
    })

    socket.on('amd:human',   () => setAmdResult('HUMAN'))
    socket.on('amd:machine', () => setAmdResult('MACHINE'))

    return () => { socket.disconnect() }
  }, [accessToken, qc])

  useEffect(() => {
    if (activeCall?.status === 'ANSWERED') {
      timerRef.current = setInterval(() => setCallTimer(t => t + 1), 1000)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [activeCall?.status])

  useEffect(() => {
    if (registeredSips.length > 0 && !selectedSip) setSelectedSip(registeredSips[0].id)
  }, [registeredSips, selectedSip])

  // ── Mutations ─────────────────────────────────────────────────────────────

  const callMutation = useMutation({
    mutationFn: () => api.post('/dialer/call', {
      destination: number.replace(/[\s\-().]/g, ''),
      sipAccountId: selectedSip,
      callerIdNumber: callerIdNum || undefined,
      notes: callNote || undefined,
    }),
    onSuccess: (res) => {
      setActiveCall(res.data)
      setAmdResult(null)
      toast.success(`Calling ${number}…`)
      setCallNote('')
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Call failed'),
  })

  const hangupMutation = useMutation({
    mutationFn: () => api.post('/dialer/hangup', { callId: activeCall!.id }),
    onSuccess: () => {
      setActiveCall(null)
      setAmdResult(null)
      clearInterval(timerRef.current!)
      setCallTimer(0)
      refetchHistory()
      refetchStats()
      refetchConcurrency()
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Hangup failed'),
  })

  // ── Keypad ────────────────────────────────────────────────────────────────

  const pressKey = useCallback((key: string) => {
    setNumber(n => n.length < 20 ? n + key : n)
  }, [])
  const backspace = useCallback(() => setNumber(n => n.slice(0, -1)), [])

  const callRef = useRef(callMutation)
  callRef.current = callMutation

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (/^[0-9*#]$/.test(e.key)) pressKey(e.key)
      if (e.key === 'Backspace') backspace()
      if (e.key === 'Enter' && number && selectedSip && !activeCall) callRef.current.mutate()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [pressKey, backspace, number, selectedSip, activeCall])

  // ── Computed ──────────────────────────────────────────────────────────────

  const planConcurLimit = concurrency?.planConcurrencyLimit ?? null
  const activeCalls     = concurrency?.activeCalls ?? 0
  const atConcurrencyLimit = planConcurLimit !== null && activeCalls >= planConcurLimit

  const noSipRegistered = registeredSips.length === 0
  const callerIdErrMsg  = callerIdError

  const canCall = (
    number.length >= 7 &&
    selectedSip &&
    !activeCall &&
    !callMutation.isPending &&
    !noSipRegistered &&
    !atConcurrencyLimit &&
    !callerIdErrMsg
  )

  const filteredHistory = (history as CallLog[]).filter(c =>
    c.destination?.includes(searchLog) ||
    (c.sipAccountName || '').toLowerCase().includes(searchLog.toLowerCase()),
  )

  // ── Caller ID validation ──────────────────────────────────────────────────

  const handleCallerIdChange = (v: string) => {
    setCallerIdNum(v)
    setCallerIdError(v ? validateCallerID(v) : null)
  }

  return (
    <div className="h-full flex flex-col space-y-5">

      {/* Audio test modal */}
      {showAudioTest && <AudioTestModal onClose={() => setAudioTest(false)} />}

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Dialer</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Place outbound calls directly from your browser via your SIP trunk
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAudioTest(true)}
            className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          >
            <AudioLines className="h-3.5 w-3.5" /> Audio Test
          </button>
          <button onClick={() => { refetchHistory(); refetchStats(); refetchConcurrency() }}
            className="p-2 border border-border rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-all">
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ── Stat bar ────────────────────────────────────────────────────────── */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Today',       value: stats.todayCalls,                  color: 'text-foreground' },
            { label: 'This Month',  value: stats.total,                       color: 'text-foreground' },
            { label: 'Answer Rate', value: `${stats.answerRate}%`,            color: 'text-green-400' },
            { label: 'Talk Time',   value: formatDuration(stats.totalDuration), color: 'text-brand-400' },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-3 text-center">
              <p className={cn('text-xl font-bold tabular-nums', s.color)}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

        {/* ── Left: Dialer panel ─────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-3">

          {/* Active call card */}
          {activeCall && (
            <div className={cn(
              'rounded-2xl border p-4 transition-all',
              activeCall.status === 'ANSWERED'
                ? 'bg-green-500/10 border-green-500/30'
                : 'bg-brand-500/10 border-brand-500/30',
            )}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className={cn('h-2.5 w-2.5 rounded-full animate-pulse',
                    activeCall.status === 'ANSWERED' ? 'bg-green-400' : 'bg-brand-400')} />
                  <span className="text-sm font-semibold">
                    {activeCall.status === 'ANSWERED' ? 'In Call' : statusLabel(activeCall.status)}
                  </span>
                </div>
                {activeCall.status === 'ANSWERED' && (
                  <span className="font-mono text-lg font-bold text-green-400">{formatDuration(callTimer)}</span>
                )}
              </div>

              <div className="space-y-1 text-xs text-muted-foreground mb-3">
                <p className="text-base font-mono text-foreground font-semibold">{activeCall.destination}</p>
                <p>SIP line: <span className="text-foreground">{activeCall.sipAccountName}</span></p>
                <p>Caller ID: <span className="text-foreground">{activeCall.callerIdNumber || '—'}</span></p>
                {amdResult && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <span>AMD:</span><AmdBadge result={amdResult} />
                  </div>
                )}
              </div>

              {/* In-call controls */}
              {activeCall.status === 'ANSWERED' && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <button onClick={() => setMuted(m => !m)}
                      className={cn('flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-medium transition-all',
                        muted ? 'bg-red-500/15 border-red-500/30 text-red-400' : 'bg-background border-border text-muted-foreground hover:bg-accent')}>
                      {muted ? <><MicOff className="h-4 w-4" /> Muted</> : <><Mic className="h-4 w-4" /> Mute</>}
                    </button>
                    <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-background border border-border">
                      <Volume2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                      <input type="range" min={0} max={100} value={volume} onChange={e => setVolume(+e.target.value)}
                        className="flex-1 accent-brand-500 h-1.5" />
                      <span className="text-[10px] text-muted-foreground w-7 text-right">{volume}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Hangup */}
              <button
                onClick={() => hangupMutation.mutate()}
                disabled={hangupMutation.isPending}
                className="w-full mt-3 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {hangupMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneOff className="h-4 w-4" />}
                End Call
              </button>
            </div>
          )}

          {/* Dialer card */}
          {!activeCall && (
            <div className="bg-card border border-border rounded-2xl p-4 space-y-4">

              {/* No SIP warning */}
              {noSipRegistered && (
                <div className="flex items-start gap-2.5 px-3 py-2.5 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                  <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-yellow-300">No SIP account registered</p>
                    <p className="text-[11px] text-yellow-400/70 mt-0.5">
                      Connect and register a SIP account before making calls.{' '}
                      <Link href="/sip-accounts" className="underline hover:text-yellow-200">Go to SIP Accounts →</Link>
                    </p>
                  </div>
                </div>
              )}

              {/* Concurrency limit warning */}
              {atConcurrencyLimit && (
                <div className="flex items-start gap-2.5 px-3 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <AlertTriangle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-red-300">
                    Concurrency limit reached ({activeCalls}/{planConcurLimit}). Wait for active calls to finish or{' '}
                    <Link href="/billing" className="underline hover:text-red-100">upgrade your plan</Link>.
                  </p>
                </div>
              )}

              {/* Number input */}
              <div className="relative">
                <input
                  type="tel"
                  value={number}
                  onChange={e => setNumber(e.target.value.replace(/[^0-9+*#\s\-().]/g, '').slice(0, 20))}
                  placeholder="+1 (555) 000-0000"
                  className="w-full px-4 py-4 pr-12 rounded-xl bg-background border border-border text-2xl font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted-foreground placeholder:text-base placeholder:font-sans placeholder:tracking-normal"
                />
                {number && (
                  <button onClick={backspace}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-all">
                    <Delete className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {KEYPAD.flat().map(key => (
                  <button key={key} onClick={() => pressKey(key)}
                    className="flex flex-col items-center justify-center py-3 rounded-xl bg-background border border-border hover:border-brand-500/50 hover:bg-brand-500/5 active:scale-95 transition-all select-none">
                    <span className="text-base font-bold leading-none">{key}</span>
                    {KEYPAD_SUB[key] && (
                      <span className="text-[9px] text-muted-foreground mt-0.5 tracking-widest">{KEYPAD_SUB[key]}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* SIP line selector */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">SIP Line</label>
                {sipAccounts.length === 0 ? (
                  <div className="px-3 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
                    No SIP accounts. <Link href="/sip-accounts" className="underline">Add one →</Link>
                  </div>
                ) : (
                  <select value={selectedSip} onChange={e => setSelectedSip(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
                    {sipAccounts.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {(s.liveStatus ?? s.status) === 'REGISTERED' ? '✓' : '✗'} — {s.sipServer}
                      </option>
                    ))}
                  </select>
                )}
                {selectedSipObj && (
                  <div className="flex items-center gap-2 text-[11px]">
                    {(selectedSipObj.liveStatus ?? selectedSipObj.status) === 'REGISTERED'
                      ? <><Wifi className="h-3 w-3 text-green-400" /><span className="text-green-400">Registered</span></>
                      : <><WifiOff className="h-3 w-3 text-yellow-400" /><span className="text-yellow-400">Not registered — calls may fail</span></>
                    }
                  </div>
                )}
              </div>

              {/* Caller ID */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Caller ID <span className="normal-case font-normal text-muted-foreground">(optional)</span>
                </label>
                <input type="tel" value={callerIdNum} onChange={e => handleCallerIdChange(e.target.value)}
                  placeholder="+12025550000"
                  className={cn(
                    'w-full px-3 py-2.5 rounded-xl bg-background border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted-foreground',
                    callerIdErrMsg ? 'border-red-500/50' : 'border-border',
                  )} />
                {callerIdErrMsg ? (
                  <p className="text-xs text-red-400">{callerIdErrMsg}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    {callerIdNum
                      ? <><span className="text-green-400">✓ Caller ID set.</span> Some providers require a verified number.</>
                      : <>Leave blank to use your SIP provider default. Some providers require a verified Caller ID.</>
                    }
                  </p>
                )}
                {selectedSipObj?.callerIdNumber && !callerIdNum && (
                  <p className="text-[11px] text-brand-400">
                    Using SIP account default: {selectedSipObj.callerIdNumber}
                  </p>
                )}
                {!selectedSipObj?.callerIdNumber && !callerIdNum && (
                  <p className="text-[11px] text-yellow-400/70">
                    No default Caller ID on this SIP account — may be rejected by some providers.
                  </p>
                )}
              </div>

              {/* Note */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Note <span className="normal-case font-normal">(optional)</span>
                </label>
                <input value={callNote} onChange={e => setCallNote(e.target.value)} placeholder="e.g. Follow-up call"
                  className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted-foreground" />
              </div>

              {/* Call button */}
              <button
                onClick={() => callMutation.mutate()}
                disabled={!canCall}
                className="w-full py-4 rounded-2xl gradient-brand text-white font-bold text-base flex items-center justify-center gap-3 transition-all disabled:opacity-40 hover:opacity-90 active:scale-[0.98]"
              >
                {callMutation.isPending
                  ? <><Loader2 className="h-5 w-5 animate-spin" /> Connecting…</>
                  : <><Phone className="h-5 w-5" /> Call</>
                }
              </button>
              <p className="text-center text-[10px] text-muted-foreground">Press Enter to call · Backspace to delete</p>
            </div>
          )}

          {/* Concurrency widget */}
          <ConcurrencyWidget concurrency={concurrency} selectedSipId={selectedSip} />

        </div>

        {/* ── Right: History ─────────────────────────────────────────────────── */}
        <div className="lg:col-span-3">
          <div className="bg-card border border-border rounded-2xl overflow-hidden h-full flex flex-col">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
              <h2 className="font-semibold flex items-center gap-2">
                <Activity className="h-4 w-4 text-muted-foreground" />
                Call History
                <span className="text-xs font-normal text-muted-foreground">({filteredHistory.length})</span>
              </h2>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                <input value={searchLog} onChange={e => setSearchLog(e.target.value)} placeholder="Search…"
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-background border border-border focus:outline-none focus:ring-1 focus:ring-brand-500 w-36" />
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
                <PhoneCall className="h-10 w-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">No calls yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  Your call history appears here. Dial a number to get started.
                </p>
              </div>
            ) : (
              <div className="overflow-auto flex-1">
                <table className="w-full text-xs min-w-[620px]">
                  <thead className="sticky top-0 bg-card border-b border-border/60 z-10">
                    <tr>
                      {['Number', 'Status', 'AMD', 'Voicemail', 'Duration', 'SIP Line', 'Caller ID', 'Time'].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {filteredHistory.map(call => (
                      <tr key={call.id}
                        className="hover:bg-accent/20 transition-colors cursor-pointer group"
                        onClick={() => { setNumber(call.destination); if (!selectedSip && call.sipAccountName) {} }}
                        title={`Click to redial ${call.destination}`}
                      >
                        {/* Number */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            {call.status === 'COMPLETED' && <CheckCircle2 className="h-3.5 w-3.5 text-green-400 flex-shrink-0" />}
                            {(call.status === 'FAILED' || call.status === 'BUSY') && <PhoneMissed className="h-3.5 w-3.5 text-red-400 flex-shrink-0" />}
                            {call.status === 'NO_ANSWER' && <XCircle className="h-3.5 w-3.5 text-yellow-400 flex-shrink-0" />}
                            {(call.status === 'RINGING' || call.status === 'INITIATING') && <PhoneIncoming className="h-3.5 w-3.5 text-brand-400 flex-shrink-0" />}
                            <span className="font-mono font-medium">{call.destination}</span>
                            <ArrowRight className="h-3 w-3 text-muted-foreground/0 group-hover:text-muted-foreground/40 transition-colors flex-shrink-0" />
                          </div>
                        </td>
                        {/* Status */}
                        <td className="px-3 py-2.5">
                          <span className={cn('font-medium', statusColor(call.status))}>
                            {statusLabel(call.status)}
                          </span>
                        </td>
                        {/* AMD */}
                        <td className="px-3 py-2.5">
                          <AmdBadge result={call.amdResult} />
                        </td>
                        {/* Voicemail drop */}
                        <td className="px-3 py-2.5">
                          {call.voicemailDropStatus ? (
                            <span className={cn('text-[10px] font-medium',
                              VOICEMAIL_LABELS[call.voicemailDropStatus]?.color ?? 'text-muted-foreground')}>
                              {VOICEMAIL_LABELS[call.voicemailDropStatus]?.label ?? call.voicemailDropStatus}
                            </span>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                        {/* Duration */}
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            <span className="font-mono">{formatDuration(call.duration ?? 0)}</span>
                          </div>
                        </td>
                        {/* SIP Line */}
                        <td className="px-3 py-2.5 max-w-[100px]">
                          <span className="text-muted-foreground truncate block">{call.sipAccountName || '—'}</span>
                        </td>
                        {/* Caller ID */}
                        <td className="px-3 py-2.5">
                          <span className="font-mono text-muted-foreground">{call.callerIdNumber || '—'}</span>
                        </td>
                        {/* Time */}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="text-muted-foreground">
                            {new Date(call.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <p className="text-muted-foreground/50 text-[10px]">
                            {new Date(call.startedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
