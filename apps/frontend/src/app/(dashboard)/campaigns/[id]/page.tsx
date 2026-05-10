'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Play, Pause, Square, Download, RefreshCw, Phone,
  CheckCircle2, XCircle, Clock, Loader2, PhoneOff, PhoneMissed,
  Activity, Users, TrendingUp, Zap, Bot, User,
} from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import Link from 'next/link'

const STATUS_COLORS: Record<string, string> = {
  QUEUED:    'text-muted-foreground bg-muted/30',
  DIALING:   'text-blue-400 bg-blue-500/10',
  RINGING:   'text-yellow-400 bg-yellow-500/10',
  ANSWERED:  'text-green-400 bg-green-500/10',
  COMPLETED: 'text-green-400 bg-green-500/10',
  BUSY:      'text-orange-400 bg-orange-500/10',
  NOANSWER:  'text-yellow-400 bg-yellow-500/10',
  FAILED:    'text-red-400 bg-red-500/10',
  CANCELLED: 'text-muted-foreground bg-muted/30',
}

const STATUS_ICONS: Record<string, any> = {
  ANSWERED:  CheckCircle2,
  COMPLETED: CheckCircle2,
  FAILED:    XCircle,
  BUSY:      PhoneOff,
  NOANSWER:  PhoneMissed,
  DIALING:   Loader2,
  RINGING:   Phone,
  QUEUED:    Clock,
  CANCELLED: XCircle,
}

const AMD_META: Record<string, { label: string; cls: string; tip: string }> = {
  HUMAN:   { label: 'Human Answered',        cls: 'text-green-400 bg-green-500/10 border-green-500/20',     tip: 'A live human picked up the call.' },
  MACHINE: { label: 'Voicemail / Machine',   cls: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',  tip: 'An answering machine was detected.' },
  NOTSURE: { label: 'Unknown',               cls: 'text-muted-foreground bg-muted/20 border-border',         tip: 'AMD could not confidently classify the answer.' },
  SILENCE: { label: 'No Speech',             cls: 'text-gray-400 bg-gray-500/10 border-gray-500/20',         tip: 'No audio was detected after answer.' },
  FAX:     { label: 'Fax',                   cls: 'text-orange-400 bg-orange-500/10 border-orange-500/20',   tip: 'A fax tone was detected.' },
}

function AmdBadge({ result }: { result?: string | null }) {
  if (!result) return <span className="text-xs text-muted-foreground">—</span>
  const m = AMD_META[result] ?? { label: result, cls: 'text-muted-foreground bg-muted/20 border-border', tip: '' }
  return (
    <span title={m.tip} className={`inline-flex items-center text-[11px] font-medium px-1.5 py-0.5 rounded-full border cursor-help ${m.cls}`}>
      {m.label}
    </span>
  )
}

function StatCard({ label, value, sub, icon: Icon, color = 'text-brand-400' }: {
  label: string; value: string | number; sub?: string; icon: any; color?: string
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        <Icon className={cn('h-4 w-4', color)} />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  )
}

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [callFilter, setCallFilter] = useState<string>('all')
  const [exportLoading, setExportLoading] = useState(false)

  const { data: campaign, isLoading } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => api.get(`/campaigns/${id}`).then(r => r.data),
    refetchInterval: 5000,
  })

  const { data: callLogs, refetch: refetchLogs } = useQuery({
    queryKey: ['campaign-logs', id, callFilter],
    queryFn: () => api.get(`/campaigns/${id}/call-logs?limit=100`).then(r => r.data),
    refetchInterval: campaign?.status === 'RUNNING' ? 3000 : false,
    enabled: !!id,
  })

  const startMut = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/start`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaign', id] }); toast.success('Campaign started') },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed to start'),
  })

  const pauseMut = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/pause`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaign', id] }); toast.success('Campaign paused') },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed to pause'),
  })

  const stopMut = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/stop`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaign', id] }); toast.success('Campaign stopped') },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Failed to stop'),
  })

  const handleExport = async () => {
    setExportLoading(true)
    try {
      const res = await api.get(`/campaigns/${id}/export`, { responseType: 'blob' })
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `campaign-${id}-results.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('CSV exported')
    } catch {
      toast.error('Export failed')
    } finally {
      setExportLoading(false)
    }
  }

  const logs = callLogs?.data ?? []
  const filteredLogs = callFilter === 'all'
    ? logs
    : logs.filter((l: any) => l.status === callFilter)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-card border border-border rounded animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (!campaign) return null

  const pct = campaign.totalContacts > 0
    ? Math.round((campaign.processedContacts / campaign.totalContacts) * 100)
    : 0

  const answerRate = campaign.processedContacts > 0
    ? Math.round((campaign.answeredCalls / campaign.processedContacts) * 100)
    : 0

  const isRunning = campaign.status === 'RUNNING'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <button
          onClick={() => router.push('/campaigns')}
          className="p-2 rounded-lg border border-border hover:bg-accent transition-all text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{campaign.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{campaign.description || 'No description'}</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Status badge */}
          <span className={cn(
            'px-3 py-1 rounded-full text-xs font-semibold border',
            campaign.status === 'RUNNING'    ? 'text-green-400 bg-green-500/10 border-green-500/20' :
            campaign.status === 'COMPLETED'  ? 'text-blue-400 bg-blue-500/10 border-blue-500/20' :
            campaign.status === 'PAUSED'     ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' :
            campaign.status === 'FAILED'     ? 'text-red-400 bg-red-500/10 border-red-500/20' :
            'text-muted-foreground bg-muted/30 border-border',
          )}>
            {isRunning && <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-400 mr-1.5 animate-pulse" />}
            {campaign.status}
          </span>

          {/* Controls */}
          {['DRAFT', 'PAUSED', 'SCHEDULED'].includes(campaign.status) && (
            <button onClick={() => startMut.mutate()} disabled={startMut.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/15 border border-green-500/30 text-green-400 text-xs font-medium hover:bg-green-500/25 transition-all">
              <Play className="h-3.5 w-3.5" />Start
            </button>
          )}
          {isRunning && (
            <button onClick={() => pauseMut.mutate()} disabled={pauseMut.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-xs font-medium hover:bg-yellow-500/25 transition-all">
              <Pause className="h-3.5 w-3.5" />Pause
            </button>
          )}
          {['RUNNING', 'PAUSED'].includes(campaign.status) && (
            <button onClick={() => { if (confirm('Stop campaign?')) stopMut.mutate() }} disabled={stopMut.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/20 transition-all">
              <Square className="h-3.5 w-3.5" />Stop
            </button>
          )}

          <button
            onClick={handleExport}
            disabled={exportLoading || logs.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-accent text-xs font-medium text-muted-foreground hover:text-foreground transition-all disabled:opacity-40"
          >
            {exportLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export CSV
          </button>
        </div>
      </div>

      {/* Progress bar (running campaigns) */}
      {(isRunning || campaign.status === 'COMPLETED') && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Progress</span>
            <span className="text-muted-foreground">
              {campaign.processedContacts.toLocaleString()} / {campaign.totalContacts.toLocaleString()} contacts
            </span>
          </div>
          <div className="h-2.5 bg-muted rounded-full overflow-hidden">
            <div
              className={cn('h-full rounded-full transition-all duration-500',
                isRunning ? 'bg-gradient-to-r from-brand-500 to-purple-500' : 'bg-green-500')}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{pct}% complete</span>
            {isRunning && (
              <span className="flex items-center gap-1">
                <Activity className="h-3 w-3 text-green-400" />
                {campaign.activeCalls} active · {campaign.callsPerMinute?.toFixed(1)} CPM
              </span>
            )}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Contacts"  value={campaign.totalContacts.toLocaleString()}    icon={Users}      color="text-blue-400" />
        <StatCard label="Answered"        value={campaign.answeredCalls.toLocaleString()}     icon={Phone}      color="text-green-400"
          sub={`${answerRate}% answer rate`} />
        <StatCard label="Human Answers"   value={campaign.humanAnswers.toLocaleString()}      icon={User}       color="text-brand-400"
          sub={campaign.answeredCalls > 0 ? `${Math.round(campaign.humanAnswers/campaign.answeredCalls*100)}% of answered` : undefined} />
        <StatCard label="Failed / No Ans" value={(campaign.failedCalls + campaign.noanswer).toLocaleString()} icon={XCircle} color="text-red-400" />
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Active Calls"   value={campaign.activeCalls}                        icon={Zap}        color="text-yellow-400" />
        <StatCard label="Machine Detect" value={campaign.machineAnswers.toLocaleString()}     icon={Bot}        color="text-purple-400" />
        <StatCard label="Avg Duration"   value={`${campaign.avgDuration?.toFixed(1) ?? 0}s`} icon={Clock}      color="text-muted-foreground" />
        <StatCard label="Failed"         value={campaign.failedCalls.toLocaleString()}        icon={XCircle}    color="text-red-400" />
      </div>

      {/* Call log table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <h2 className="font-semibold text-sm">Call Log</h2>
          <div className="flex items-center gap-2">
            {isRunning && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                Live
              </span>
            )}
            {/* Status filter */}
            <select
              value={callFilter}
              onChange={e => setCallFilter(e.target.value)}
              className="text-xs px-2 py-1.5 rounded-lg bg-background border border-border focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="all">All Statuses</option>
              <option value="ANSWERED">Answered</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="BUSY">Busy</option>
              <option value="NOANSWER">No Answer</option>
              <option value="RINGING">Ringing</option>
            </select>
            <button onClick={() => refetchLogs()} className="p-1.5 rounded-lg border border-border hover:bg-accent transition-all text-muted-foreground">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">
            {isRunning ? 'Waiting for calls...' : 'No call logs yet'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {['Phone', 'Status', 'Duration', 'AMD', 'Hangup Cause', 'Time'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredLogs.map((log: any) => {
                  const Icon = STATUS_ICONS[log.status] ?? Phone
                  const isSpin = ['DIALING', 'RINGING'].includes(log.status)
                  return (
                    <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 font-mono font-medium">{log.phone}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-semibold text-[11px]', STATUS_COLORS[log.status] ?? '')}>
                          <Icon className={cn('h-3 w-3', isSpin && 'animate-spin')} />
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {log.duration != null ? `${log.duration}s` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <AmdBadge result={log.amdResult} />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-[11px]">
                        {log.hangupCause ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(log.startedAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {callLogs?.total > filteredLogs.length && (
              <p className="text-center text-xs text-muted-foreground py-3 border-t border-border">
                Showing {filteredLogs.length} of {callLogs.total} calls
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
