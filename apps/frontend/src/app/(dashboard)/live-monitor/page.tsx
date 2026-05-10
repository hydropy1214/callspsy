'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Activity, Phone, Wifi, WifiOff, Server, TrendingUp, Zap,
  Circle, AlertTriangle, CheckCircle2, Radio,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useLiveStats } from '@/hooks/useLiveStats'
import { getStatusColor, getMosColor, formatPhoneNumber, timeAgo, formatNumber } from '@/lib/utils'
import { cn } from '@/lib/utils'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import Link from 'next/link'

export default function LiveMonitorPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['live-monitor', 'stats'],
    queryFn: () => api.get('/live-monitor/stats').then(r => r.data),
    refetchInterval: 3000,
  })

  const { data: rtpData = [] } = useQuery({
    queryKey: ['live-monitor', 'rtp'],
    queryFn: () => api.get('/live-monitor/rtp').then(r => r.data).catch(() => []),
    refetchInterval: 5000,
  })

  const { liveStats, events, connected } = useLiveStats()
  const [mosHistory, setMosHistory] = useState<Array<{ time: string; mos: number }>>([])

  useEffect(() => {
    const now = format(new Date(), 'HH:mm:ss')
    if (liveStats.activeCalls > 0) {
      setMosHistory(prev => [...prev.slice(-30), { time: now, mos: 4.1 }])
    }
  }, [liveStats])

  const activeCalls     = liveStats.activeCalls ?? stats?.activeCalls ?? 0
  const eslConnected    = stats?.freeswitchConnected ?? false
  const sipAccounts     = stats?.sipStatus ?? []
  const registeredSip   = sipAccounts.filter((a: any) => a.status === 'REGISTERED').length
  const hasSip          = sipAccounts.length > 0

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Live Monitor</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Real-time campaign activity and SIP account status
          </p>
        </div>

        {/* Dashboard connection status — this is the WebSocket connection to CallsPsy backend, NOT SIP */}
        <div className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border',
          connected
            ? 'text-green-400 bg-green-400/10 border-green-400/20'
            : 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
        )}>
          <Circle className={cn('h-2 w-2 fill-current', connected ? 'animate-pulse' : '')} />
          {connected ? 'Dashboard realtime connected' : 'Reconnecting…'}
        </div>
      </div>

      {/* No SIP accounts warning */}
      {!hasSip && (
        <div className="flex items-start gap-3 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
          <AlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-yellow-300">No SIP accounts connected</p>
            <p className="text-xs text-yellow-400/70 mt-1">
              You need at least one registered SIP account to run campaigns.
              {' '}<Link href="/sip-accounts" className="underline hover:text-yellow-200">Add a SIP account →</Link>
            </p>
          </div>
        </div>
      )}

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Active Calls */}
        <div className={cn(
          'rounded-xl border p-4 flex items-center gap-3',
          activeCalls > 0 ? 'bg-green-500/15 border-green-500/20' : 'bg-muted/30 border-border',
        )}>
          <Phone className={cn('h-5 w-5', activeCalls > 0 ? 'text-green-400' : 'text-muted-foreground')} />
          <div>
            <p className={cn('text-2xl font-bold tabular-nums', activeCalls > 0 ? 'text-green-400' : 'text-foreground')}>
              {activeCalls}
            </p>
            <p className="text-xs text-muted-foreground">Active Calls</p>
          </div>
        </div>

        {/* Active Campaigns */}
        <div className="rounded-xl border bg-brand-500/15 border-brand-500/20 p-4 flex items-center gap-3">
          <Activity className="h-5 w-5 text-brand-400" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-brand-400">
              {stats?.activeCampaigns?.length ?? 0}
            </p>
            <p className="text-xs text-muted-foreground">Campaigns Running</p>
          </div>
        </div>

        {/* Calls/Min */}
        <div className="rounded-xl border bg-blue-500/15 border-blue-500/20 p-4 flex items-center gap-3">
          <TrendingUp className="h-5 w-5 text-blue-400" />
          <div>
            <p className="text-2xl font-bold tabular-nums text-blue-400">
              {liveStats.callsPerMinute?.toFixed(1) ?? '0.0'}
            </p>
            <p className="text-xs text-muted-foreground">Calls / Min</p>
          </div>
        </div>

        {/* SIP Registered */}
        <div className={cn(
          'rounded-xl border p-4 flex items-center gap-3',
          registeredSip > 0
            ? 'bg-green-500/15 border-green-500/20'
            : hasSip
              ? 'bg-red-500/10 border-red-500/20'
              : 'bg-muted/30 border-border',
        )}>
          <Wifi className={cn(
            'h-5 w-5',
            registeredSip > 0 ? 'text-green-400' : hasSip ? 'text-red-400' : 'text-muted-foreground',
          )} />
          <div>
            <p className={cn(
              'text-2xl font-bold tabular-nums',
              registeredSip > 0 ? 'text-green-400' : hasSip ? 'text-red-400' : 'text-foreground',
            )}>
              {hasSip ? `${registeredSip}/${sipAccounts.length}` : '—'}
            </p>
            <p className="text-xs text-muted-foreground">SIP Registered</p>
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Active Campaigns */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Radio className="h-4 w-4 text-brand-400" />
            Active Campaigns
          </h3>
          {(!stats?.activeCampaigns || stats.activeCampaigns.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Zap className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>No campaigns running</p>
              <p className="text-xs mt-1 opacity-70">
                <Link href="/campaigns" className="hover:text-foreground underline">Start a campaign →</Link>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.activeCampaigns.map((c: any) => {
                const pct = c.totalContacts > 0 ? (c.processedContacts / c.totalContacts) * 100 : 0
                return (
                  <div key={c.id} className="p-3 bg-muted/30 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
                        <span className="font-medium text-sm truncate">{c.name}</span>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 text-xs text-muted-foreground">
                        <span className="text-green-400 font-bold">{c.activeCalls} active</span>
                        <span>{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-green-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>{c.processedContacts}/{c.totalContacts} dialed</span>
                      <span>{c.answeredCalls} answered</span>
                      <span>{c.humanAnswers} human</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Live events feed */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2">
              <Activity className="h-4 w-4 text-muted-foreground" />
              Live Events Feed
            </h3>
            <span className="text-xs text-muted-foreground">{events.length} events</span>
          </div>
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {events.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>Waiting for call events…</p>
                <p className="text-xs mt-1 opacity-70">Events appear here in real time once campaigns start</p>
              </div>
            ) : events.slice(0, 20).map((event: any, i: number) => (
              <div key={i} className="flex items-center gap-2 py-1.5 text-xs border-b border-border/30">
                <span className={cn(
                  'px-1.5 py-0.5 rounded border text-xs flex-shrink-0',
                  event.amdResult ? getStatusColor(event.amdResult) : 'text-muted-foreground bg-muted border-border',
                )}>
                  {event.amdResult ?? event.type?.replace('call:', '').toUpperCase() ?? 'EVENT'}
                </span>
                <span className="font-mono flex-1 truncate">
                  {formatPhoneNumber(event.phone || '')}
                </span>
                {event.duration !== undefined && (
                  <span className="text-muted-foreground">{event.duration}s</span>
                )}
                <span className="text-muted-foreground flex-shrink-0">{timeAgo(event.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* SIP Account Status */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-semibold">SIP Account Status</h3>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {/* Voice Engine (FreeSWITCH ESL) status — separate from SIP registration */}
            <div className={cn(
              'flex items-center gap-1.5 px-2 py-1 rounded-full border',
              eslConnected
                ? 'text-green-400 bg-green-500/10 border-green-500/20'
                : 'text-orange-400 bg-orange-500/10 border-orange-500/20',
            )}>
              <Circle className={cn('h-1.5 w-1.5 fill-current', eslConnected ? 'animate-pulse' : '')} />
              {eslConnected ? 'Voice engine ready' : 'Voice engine standby'}
            </div>
          </div>
        </div>

        {sipAccounts.length === 0 ? (
          <div className="text-center py-6">
            <WifiOff className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-1">No SIP accounts configured</p>
            <p className="text-xs text-muted-foreground/60 mb-3">
              Add a SIP account from your provider (Vonage, Telnyx, Twilio, Plivo, etc.) to enable outbound calling.
            </p>
            <Link
              href="/sip-accounts"
              className="inline-flex items-center gap-2 px-4 py-2 gradient-brand rounded-lg text-white text-xs font-medium hover:opacity-90"
            >
              <Server className="h-3.5 w-3.5" /> Add SIP Account
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sipAccounts.map((acc: any) => {
              const isReg = acc.status === 'REGISTERED'
              return (
                <div key={acc.id} className={cn(
                  'flex items-center gap-3 p-3 rounded-xl border',
                  isReg ? 'bg-green-500/10 border-green-500/20' : 'bg-muted/30 border-border',
                )}>
                  <div className={cn(
                    'h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0',
                    isReg ? 'bg-green-500/20' : 'bg-muted',
                  )}>
                    {isReg
                      ? <Wifi className="h-4 w-4 text-green-400" />
                      : <WifiOff className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{acc.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{acc.sipServer}</p>
                    <span className={cn(
                      'text-[10px] font-semibold px-1.5 py-0.5 rounded-full border mt-1 inline-block',
                      isReg
                        ? 'text-green-400 bg-green-500/10 border-green-500/20'
                        : 'text-muted-foreground bg-muted border-border',
                    )}>
                      {acc.status}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* RTP quality chart (only shown when there's data) */}
      {(rtpData as any[]).length > 0 && (
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-400" />
            Call Quality (MOS Score)
          </h3>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={rtpData as any[]}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="timestamp" tick={{ fontSize: 10 }} stroke="rgba(255,255,255,0.2)" />
              <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} stroke="rgba(255,255,255,0.2)" />
              <Tooltip
                contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
              />
              <Line type="monotone" dataKey="mos" stroke="#6366f1" strokeWidth={2} dot={false} name="MOS" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

    </div>
  )
}
