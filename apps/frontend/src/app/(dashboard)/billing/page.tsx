'use client'

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  CreditCard, Check, Zap, Loader2, ExternalLink,
  AlertTriangle, Phone, Shield, Users, X,
} from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// Mirror of backend PLAN_DETAILS for UI badges / periods
const PLAN_META: Record<string, { period: string; highlight: boolean; badge: string | null }> = {
  FREE:       { period: '3 days',  highlight: false, badge: 'Free Trial' },
  TRIAL:      { period: '3 days',  highlight: false, badge: 'Free Trial' },
  STARTER:    { period: '15 days', highlight: true,  badge: 'Most Popular' },
  GROWTH:     { period: 'month',   highlight: false, badge: null },
  SCALE:      { period: 'month',   highlight: false, badge: null },
  PRO:        { period: 'month',   highlight: false, badge: null },
  ENTERPRISE: { period: 'custom',  highlight: false, badge: null },
}

function planPriceLabel(plan: any) {
  if (plan.price === 0) return 'Free'
  if (!plan.price) return 'Custom'
  const period = PLAN_META[plan.id]?.period ?? 'month'
  return `$${plan.price} / ${period}`
}

export default function BillingPage() {
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)

  const { data: plans = [] } = useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: () => api.get('/billing/plans').then(r => r.data),
  })

  const { data: subscription, refetch: refetchSub } = useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: () => api.get('/billing/subscription').then(r => r.data),
  })

  const checkoutMutation = useMutation({
    mutationFn: (plan: string) => api.post('/billing/checkout', { plan }).then(r => r.data),
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url
      } else {
        toast.error('Stripe not configured. Contact support@callspsy.com.')
      }
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Checkout failed'),
  })

  const cancelMutation = useMutation({
    mutationFn: () => api.post('/billing/cancel').then(r => r.data),
    onSuccess: () => {
      toast.success('Subscription cancelled. Access continues until end of billing period.')
      setShowCancelConfirm(false)
      refetchSub()
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Cancellation failed. Contact support@callspsy.com.'),
  })

  const currentPlan = subscription?.plan ?? 'TRIAL'
  // Filter out legacy PRO plan from display (mapped to SCALE) and show distinct plans only
  const displayPlans = plans.filter((p: any) => p.id !== 'FREE' && p.id !== 'PRO')

  return (
    <div className="space-y-8">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Billing & Plans</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage your subscription and upgrade your dialing power.</p>
      </div>

      {/* Current plan banner */}
      {subscription && (
        <div className="bg-brand-500/10 border border-brand-500/30 rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Current Plan</p>
              <p className="text-2xl font-bold text-brand-300">
                {subscription.planDetails?.name ?? currentPlan}
              </p>
              {subscription.trialEndsAt && (
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  Trial ends {new Date(subscription.trialEndsAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex gap-6">
              <div className="text-center">
                <p className="text-3xl font-bold">{subscription.maxConcurrentCalls ?? 2}</p>
                <p className="text-xs text-muted-foreground">concurrent calls</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold">
                  {subscription.planDetails?.maxSipAccounts === -1 ? '∞' : (subscription.planDetails?.maxSipAccounts ?? 1)}
                </p>
                <p className="text-xs text-muted-foreground">SIP accounts</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plans grid */}
      <div>
        <h2 className="text-base font-semibold mb-4">Available Plans</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {displayPlans.map((plan: any) => {
            const isCurrent = plan.id === currentPlan
            const meta = PLAN_META[plan.id] ?? { period: 'month', highlight: false, badge: null }

            return (
              <div
                key={plan.id}
                className={cn(
                  'relative bg-card border rounded-2xl p-5 flex flex-col transition-all',
                  meta.highlight
                    ? 'border-brand-500 shadow-lg shadow-brand-500/10'
                    : 'border-border hover:border-brand-500/30',
                )}
              >
                {meta.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className={cn(
                      'px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap',
                      meta.highlight ? 'gradient-brand text-white' : 'bg-muted text-muted-foreground border border-border',
                    )}>
                      {meta.badge}
                    </span>
                  </div>
                )}

                <div className="mb-4">
                  <h3 className="font-bold text-base">{plan.name}</h3>
                  <div className="flex items-baseline gap-1 mt-1">
                    {!plan.price && plan.id === 'ENTERPRISE' ? (
                      <span className="text-xl font-bold text-muted-foreground">Custom</span>
                    ) : plan.price === 0 ? (
                      <span className="text-2xl font-bold">Free</span>
                    ) : (
                      <>
                        <span className="text-2xl font-bold">${plan.price}</span>
                        <span className="text-muted-foreground text-sm">/ {meta.period}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-1.5 mb-4">
                  {[
                    { label: 'Concurrent', value: plan.maxConcurrent === 250 ? '250+' : plan.maxConcurrent },
                    { label: 'SIP Accounts', value: plan.maxSipAccounts === -1 ? '∞' : plan.maxSipAccounts },
                    { label: 'Contacts', value: plan.maxContacts === -1 ? '∞' : (plan.maxContacts === 10 ? '10' : '∞') },
                    { label: 'Campaigns', value: plan.maxCampaigns === -1 ? '∞' : plan.maxCampaigns },
                  ].map(s => (
                    <div key={s.label} className="bg-muted/30 rounded-lg px-2 py-1.5 text-center">
                      <p className="font-semibold text-sm">{s.value}</p>
                      <p className="text-muted-foreground text-[10px]">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Features */}
                <ul className="space-y-1.5 mb-5 flex-1">
                  {plan.features.map((f: string) => (
                    <li key={f} className="flex items-start gap-2 text-xs">
                      <Check className={cn('h-3.5 w-3.5 mt-0.5 flex-shrink-0', meta.highlight ? 'text-brand-400' : 'text-green-400')} />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {isCurrent ? (
                  <div className="w-full py-2 text-center text-xs text-muted-foreground border border-border rounded-lg">
                    ✓ Current Plan
                  </div>
                ) : plan.id === 'ENTERPRISE' ? (
                  <a
                    href="mailto:sales@callspsy.com"
                    className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10 text-xs font-medium transition-all"
                  >
                    Contact Sales <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <button
                    onClick={() => checkoutMutation.mutate(plan.id)}
                    disabled={checkoutMutation.isPending}
                    className={cn(
                      'w-full py-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50',
                      meta.highlight
                        ? 'gradient-brand text-white hover:opacity-90'
                        : 'border border-border hover:bg-accent',
                    )}
                  >
                    {checkoutMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                    {currentPlan === 'TRIAL' || currentPlan === 'FREE' ? 'Start' : 'Switch to'} {plan.name}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Add-ons note */}
      <div className="bg-card border border-border rounded-xl p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground mb-1">Need more capacity?</p>
        Add-ons are available: +25 calls ($49/mo), +50 calls ($89/mo), +100 calls ($149/mo),
        white label ($199/mo), call recording ($49/mo), compliance tools ($99/mo).
        {' '}<a href="mailto:sales@callspsy.com" className="text-brand-400 hover:underline">Contact sales</a> to add them to your plan.
      </div>

      {/* Cancel subscription */}
      {subscription && subscription.plan !== 'TRIAL' && subscription.plan !== 'FREE' && subscription.status === 'ACTIVE' && (
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <h3 className="font-semibold text-sm">Cancel Subscription</h3>
          </div>
          {!showCancelConfirm ? (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                You will retain access until the end of your current billing period.
              </p>
              <button
                onClick={() => setShowCancelConfirm(true)}
                className="ml-4 px-3 py-1.5 text-xs border border-red-500/30 text-red-400 rounded-lg hover:bg-red-500/10 transition-colors flex-shrink-0"
              >
                Cancel Plan
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-red-400">
                Are you sure? You will lose access to {subscription.planDetails?.name ?? subscription.plan} features at end of period.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => cancelMutation.mutate()}
                  disabled={cancelMutation.isPending}
                  className="px-4 py-2 bg-red-500 text-white text-xs rounded-lg hover:bg-red-600 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {cancelMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Yes, cancel my plan
                </button>
                <button
                  onClick={() => setShowCancelConfirm(false)}
                  className="px-4 py-2 border border-border text-xs rounded-lg hover:bg-accent transition-colors flex items-center gap-1.5"
                >
                  <X className="h-3.5 w-3.5" /> Keep my plan
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Billing info */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm">Billing Information</h3>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Billing is managed securely through Stripe. Paid plans include unlimited contacts, campaigns,
          and calls through your own SIP trunk. Invoices are sent to your registered email.
        </p>
        <p className="text-xs text-muted-foreground/60 mt-3">
          Users are responsible for TCPA, GDPR, DNC, and local calling compliance.
        </p>
        {subscription?.invoices?.length > 0 && (
          <div className="mt-4 space-y-2">
            <h4 className="text-sm font-medium">Recent Invoices</h4>
            {subscription.invoices.map((inv: any) => (
              <div key={inv.id} className="flex items-center justify-between text-sm py-2 border-b border-border/50">
                <span className="text-muted-foreground">{new Date(inv.createdAt).toLocaleDateString()}</span>
                <span className="font-medium">${(inv.amount / 100).toFixed(2)}</span>
                <span className={cn('text-xs px-2 py-0.5 rounded-full', inv.status === 'PAID' ? 'text-green-400 bg-green-400/10' : 'text-yellow-400 bg-yellow-400/10')}>
                  {inv.status}
                </span>
                {inv.pdf && (
                  <a href={inv.pdf} target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:underline text-xs flex items-center gap-1">
                    PDF <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  )
}
