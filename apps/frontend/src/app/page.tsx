'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import {
  PhoneCall, Mic2, BarChart3, Users, Zap, Shield, CheckCircle2,
  ChevronRight, Play, TrendingUp, Clock, Globe, HeadphonesIcon,
  ArrowRight, Star, Phone, Volume2, Activity, Menu, X, Minus,
  Plus as PlusIcon, Sparkles, Check,
} from 'lucide-react'

// ── Pricing plans ─────────────────────────────────────────────────────────────
const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    description: 'Start broadcasting with your own SIP — no credit card needed.',
    highlight: false,
    badge: null,
    cta: 'Start Free',
    ctaHref: '/signup?plan=free',
    features: [
      'Unlimited calls through your SIP',
      'Unlimited contact lists',
      '1 SIP account',
      '1 campaign at a time',
      '2 parallel calls',
      'Basic reports',
      'CallsPsy branding',
      'Community / email support',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 49,
    description: 'More concurrency and no campaign limits for growing teams.',
    highlight: false,
    badge: null,
    cta: 'Start Trial',
    ctaHref: '/signup?plan=starter',
    features: [
      'Unlimited calls through your SIP',
      'Unlimited contacts',
      'Unlimited contact lists',
      'Unlimited campaigns',
      '10 parallel calls',
      '2 SIP accounts',
      'Audio upload',
      'CSV import / export',
      'Basic AMD',
      'Live monitor',
      'Email support',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 99,
    description: 'The full platform for regular high-volume campaigns.',
    highlight: true,
    badge: 'Most Popular',
    cta: 'Start Trial',
    ctaHref: '/signup?plan=growth',
    features: [
      'Unlimited calls through your SIP',
      'Unlimited contacts',
      'Unlimited contact lists',
      'Unlimited campaigns',
      '30 parallel calls',
      '5 SIP accounts',
      'AMD detection',
      'Voicemail drop',
      'Webhooks',
      'Advanced analytics',
      'CSV reports',
      'Priority support',
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    price: 165,
    description: 'High-speed campaigns with advanced controls and routing.',
    highlight: false,
    badge: null,
    cta: 'Start Trial',
    ctaHref: '/signup?plan=scale',
    features: [
      'Unlimited calls through your SIP',
      'Unlimited contacts',
      'Unlimited contact lists',
      'Unlimited campaigns',
      '60 parallel calls',
      '10 SIP accounts',
      'Press-1 campaigns',
      'Voicemail drop',
      'Webhooks',
      'Advanced AMD controls',
      'Call result export',
      'Priority support',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 249,
    description: 'Serious scale with team access, recording, and SLA.',
    highlight: false,
    badge: null,
    cta: 'Start Trial',
    ctaHref: '/signup?plan=pro',
    features: [
      'Unlimited calls through your SIP',
      'Unlimited contacts',
      'Unlimited contact lists',
      'Unlimited campaigns',
      '100 parallel calls',
      'Unlimited SIP accounts',
      'Advanced routing',
      'Multiple caller IDs',
      'Webhooks / API',
      'Team access',
      'Call recording',
      'SLA support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: null,
    description: 'Dedicated infrastructure, white-label, and custom everything.',
    highlight: false,
    badge: null,
    cta: 'Contact Sales',
    ctaHref: '/contact',
    features: [
      '250+ parallel calls',
      'Dedicated infrastructure',
      'White-label dashboard',
      'Custom domain',
      'Custom SIP routing',
      'Dedicated support',
      'Compliance review',
      'Custom reporting',
      'Custom integrations',
    ],
  },
]

const ADDONS = [
  { name: 'Extra 25 parallel calls', price: '$49/mo' },
  { name: 'Extra 50 parallel calls', price: '$89/mo' },
  { name: 'Extra 100 parallel calls', price: '$149/mo' },
  { name: 'White label', price: '$199/mo' },
  { name: 'Custom domain', price: '$49/mo' },
  { name: 'Call recording', price: '$49/mo' },
  { name: 'Advanced compliance tools', price: '$99/mo' },
  { name: 'Dedicated server', price: 'Custom' },
]

const STATS = [
  { value: '99.9%', label: 'Uptime SLA' },
  { value: '<2s', label: 'Call setup time' },
  { value: '290+', label: 'Calls per minute' },
  { value: '5s', label: 'AMD detection' },
]

const FEATURES = [
  {
    icon: PhoneCall,
    title: 'Outbound Voice Campaigns',
    desc: 'Launch broadcast calls to thousands of contacts with configurable concurrency and call rate. Full campaign lifecycle — start, pause, stop anytime.',
  },
  {
    icon: Mic2,
    title: 'Answering Machine Detection',
    desc: 'Automatically distinguish humans from voicemail in under 5 seconds. Play your message to humans, drop a voicemail, or hang up — per campaign.',
  },
  {
    icon: Activity,
    title: 'Real-Time Live Monitor',
    desc: 'Every call updates live on your dashboard. See active calls, AMD results, and answer rates as they happen — no refresh needed.',
  },
  {
    icon: Users,
    title: 'Contact List Management',
    desc: 'Upload contacts via CSV. Numbers are validated, deduplicated, and checked against your opt-out list automatically.',
  },
  {
    icon: BarChart3,
    title: 'Campaign Analytics',
    desc: 'Answer rate, human rate, voicemail rate, average duration, total talk time — every metric you need to understand your campaign.',
  },
  {
    icon: Globe,
    title: 'Webhook Integrations',
    desc: 'Fire HTTP callbacks to your CRM or backend when calls answer, complete, or fail. HMAC-signed payloads for security.',
  },
  {
    icon: Volume2,
    title: 'Audio File Management',
    desc: 'Upload MP3 or WAV messages, preview in-browser, and assign per-campaign. Separate voicemail audio for AMD scenarios.',
  },
  {
    icon: Shield,
    title: 'Encrypted SIP Signalling',
    desc: 'TLS transport and SRTP media encryption supported out of the box. Your calls and credentials stay private.',
  },
]

const TESTIMONIALS = [
  {
    quote: "We went from managing calls manually in a spreadsheet to running 5,000-contact campaigns in an afternoon. The live monitor alone is worth it.",
    author: "Marcus T.",
    role: "Operations Director",
    company: "Apex Recovery Group",
  },
  {
    quote: "AMD detection is accurate enough that we're not annoying people by playing to voicemail. That's a big deal for our brand.",
    author: "Sandra K.",
    role: "Marketing Manager",
    company: "SunPath Financial",
  },
  {
    quote: "The webhook integration pushed results straight into our CRM. Setup was under 30 minutes. We were live the same day.",
    author: "James R.",
    role: "CTO",
    company: "ClearRoute Services",
  },
]

const FAQS = [
  {
    q: 'Do you limit total calls?',
    a: 'No. Paid plans include unlimited calls through your own SIP provider. Your SIP provider controls call costs, routes, and minute usage. CallsPsy limits only parallel calls based on your selected plan.',
  },
  {
    q: 'Do you limit contacts or lists?',
    a: 'No. Paid plans include unlimited contacts and unlimited contact lists.',
  },
  {
    q: 'What are parallel calls?',
    a: 'Parallel calls are the number of calls CallsPsy can run at the same time. More parallel calls means faster campaigns. A 10-parallel-call plan is good for small campaigns. 30–60 parallel calls are better for regular high-volume campaigns. 100+ are for serious scale.',
  },
  {
    q: 'Why do I need a SIP provider?',
    a: 'CallsPsy is the dialing and campaign platform. Your SIP provider connects calls to the phone network and charges for call minutes. CallsPsy provides the campaign engine, dialing control, AMD, voicemail drop, live monitoring, analytics, and automation.',
  },
  {
    q: 'How should I choose a plan?',
    a: 'Choose based on how fast you want campaigns to complete. A 10-parallel-call plan is good for small campaigns. 30 to 60 parallel calls are better for regular high-volume campaigns. 100+ parallel calls are for serious scale.',
  },
  {
    q: 'Is my SIP password stored securely?',
    a: 'Yes. SIP credentials are encrypted with AES-256 before being stored. They are never logged or exposed in API responses.',
  },
  {
    q: 'Can I cancel any time?',
    a: 'Yes. Cancel from your billing settings at any time. You keep access until the end of your billing period. No auto-charge.',
  },
  {
    q: 'What audio formats are supported?',
    a: 'MP3 and WAV are both supported. We recommend 8kHz mono WAV for best telephony compatibility and smallest file size.',
  },
]

export default function LandingPage() {
  const router = useRouter()
  const token = useAuthStore(s => s.accessToken)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  useEffect(() => {
    if (token) router.replace('/dashboard')
  }, [token, router])

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <nav className="border-b border-border/50 backdrop-blur-sm sticky top-0 z-50 bg-background/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg gradient-brand flex items-center justify-center">
              <Phone className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg">CallsPsy</span>
          </div>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#testimonials" className="hover:text-foreground transition-colors">Testimonials</a>
          </div>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-3">
            <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Sign In
            </Link>
            <Link
              href="/signup?plan=free"
              className="gradient-brand text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition-all"
            >
              Get Started Free
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-background/95 backdrop-blur-sm">
            <div className="px-4 py-4 space-y-1">
              {[
                { label: 'Features', href: '#features' },
                { label: 'Pricing', href: '#pricing' },
                { label: 'Testimonials', href: '#testimonials' },
              ].map(link => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm hover:bg-accent transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-2 border-t border-border space-y-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm hover:bg-accent transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup?plan=free"
                  onClick={() => setMobileOpen(false)}
                  className="block gradient-brand text-white px-3 py-2.5 rounded-lg text-sm font-medium text-center"
                >
                  Get Started Free
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-24 sm:py-32">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative">
          <div className="inline-flex items-center gap-2 bg-brand-500/10 border border-brand-500/20 rounded-full px-4 py-1.5 text-sm text-brand-400 mb-8">
            <Zap className="h-3.5 w-3.5" />
            <span>Bring your SIP. Pay only for parallel calling power.</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 max-w-4xl mx-auto leading-tight">
            Unlimited calls.{' '}
            <span className="bg-gradient-to-r from-brand-400 to-purple-400 bg-clip-text text-transparent">
              Unlimited contacts.
            </span>
            <br />
            Pay only for parallel dialing power.
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-4 leading-relaxed">
            Bring your own SIP provider and run outbound voice campaigns without per-call or
            contact-list limits. Choose a plan based on how many calls you want running at the
            same time.
          </p>
          <p className="text-sm text-muted-foreground/70 max-w-2xl mx-auto mb-10 leading-relaxed">
            CallsPsy does not sell call minutes. Your SIP provider handles call costs.
            CallsPsy provides the campaign engine, dialing control, AMD, voicemail drop,
            live monitoring, analytics, and automation.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup?plan=free"
              className="gradient-brand text-white px-8 py-3.5 rounded-xl font-semibold text-base hover:opacity-90 transition-all flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              Start Free — No Card Needed
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#demo"
              className="border border-border px-8 py-3.5 rounded-xl font-medium text-base hover:bg-accent transition-all flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              <Play className="h-4 w-4 text-brand-400" />
              See Demo
            </a>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            No credit card required · Free plan forever · Upgrade anytime
          </p>
        </div>
      </section>

      {/* ── Stats ────────────────────────────────────────────────────────────── */}
      <section className="border-y border-border/50 bg-card/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
          {STATS.map(s => (
            <div key={s.label} className="text-center">
              <div className="text-3xl font-bold text-brand-400 mb-1">{s.value}</div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────────── */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Launch a campaign in minutes</h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">Four steps from sign-up to calls going out.</p>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { step: '01', icon: Phone, title: 'Connect your SIP account', desc: 'Add your SIP credentials. CallsPsy verifies registration instantly via TLS.' },
              { step: '02', icon: Users, title: 'Upload your contacts', desc: 'Import a CSV. Numbers are validated and deduplicated automatically. Unlimited contacts.' },
              { step: '03', icon: Volume2, title: 'Upload your audio', desc: 'Drop an MP3 or WAV. Preview it in the browser before going live.' },
              { step: '04', icon: TrendingUp, title: 'Launch and monitor', desc: 'Start the campaign. Watch every call update live on your dashboard.' },
            ].map(item => (
              <div key={item.step} className="relative group">
                <div className="bg-card border border-border rounded-2xl p-6 h-full hover:border-brand-500/40 transition-all">
                  <div className="text-5xl font-bold text-brand-500/20 mb-4 group-hover:text-brand-500/30 transition-colors">{item.step}</div>
                  <item.icon className="h-6 w-6 text-brand-400 mb-3" />
                  <h3 className="font-semibold mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────────────── */}
      <section id="features" className="py-24 bg-card/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Everything you need to run voice campaigns</h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">No missing features. No duct-taped integrations.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-card border border-border rounded-xl p-5 hover:border-brand-500/40 transition-all group">
                <div className="h-10 w-10 rounded-lg bg-brand-500/10 flex items-center justify-center mb-4 group-hover:bg-brand-500/20 transition-colors">
                  <f.icon className="h-5 w-5 text-brand-400" />
                </div>
                <h3 className="font-semibold mb-2 text-sm">{f.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Dashboard demo preview ────────────────────────────────────────────── */}
      <section id="demo" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-6">Every call, tracked in real time</h2>
              <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
                The live monitor shows you active calls, AMD results, and answer rates as they
                happen. No more guessing how your campaign is performing.
              </p>
              <ul className="space-y-4">
                {[
                  'Live call counter — active, answered, and failed calls',
                  'AMD outcome per call — human, machine, or unsure',
                  'Answer rate and human rate calculated in real time',
                  'Full call log with duration and hangup cause',
                  'Downloadable CSV report for any campaign',
                ].map(item => (
                  <li key={item} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 className="h-5 w-5 text-brand-400 flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/signup?plan=free"
                className="inline-flex items-center gap-2 gradient-brand text-white px-6 py-3 rounded-xl font-medium mt-8 hover:opacity-90 transition-all text-sm"
              >
                Try it free
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Mock dashboard preview */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-2xl">
              <div className="border-b border-border px-4 py-3 flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-500/60" />
                <div className="h-3 w-3 rounded-full bg-yellow-500/60" />
                <div className="h-3 w-3 rounded-full bg-green-500/60" />
                <span className="text-xs text-muted-foreground ml-2">callspsy.com/live-monitor</span>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Active', value: '12', color: 'text-brand-400' },
                    { label: 'Answered', value: '847', color: 'text-green-400' },
                    { label: 'Answer Rate', value: '79.2%', color: 'text-purple-400' },
                  ].map(s => (
                    <div key={s.label} className="bg-background rounded-lg p-3 text-center">
                      <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[
                    { phone: '+1 (212) 555-0134', status: 'HUMAN',   duration: '8s', color: 'text-green-400 bg-green-400/10' },
                    { phone: '+1 (310) 555-0291', status: 'CALLING', duration: '—',  color: 'text-brand-400 bg-brand-400/10 animate-pulse' },
                    { phone: '+1 (415) 555-0088', status: 'MACHINE', duration: '0s', color: 'text-yellow-400 bg-yellow-400/10' },
                    { phone: '+1 (214) 555-0177', status: 'HUMAN',   duration: '6s', color: 'text-green-400 bg-green-400/10' },
                    { phone: '+1 (303) 555-0042', status: 'NO_ANS',  duration: '0s', color: 'text-muted-foreground bg-muted/30' },
                  ].map((c, i) => (
                    <div key={i} className="flex items-center justify-between bg-background rounded-lg px-3 py-2">
                      <span className="text-xs text-muted-foreground font-mono">{c.phone}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{c.duration}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.color}`}>{c.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────────────────────── */}
      <section id="testimonials" className="py-24 bg-card/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Trusted by teams who can&apos;t afford downtime</h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">Real results from real campaigns.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.author} className="bg-card border border-border rounded-2xl p-6 flex flex-col">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 text-yellow-400 fill-yellow-400" />)}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed flex-1 mb-5">&ldquo;{t.quote}&rdquo;</p>
                <div>
                  <div className="font-semibold text-sm">{t.author}</div>
                  <div className="text-xs text-muted-foreground">{t.role} · {t.company}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ──────────────────────────────────────────────────────────── */}
      <section id="pricing" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-6">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Simple, transparent pricing</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Pricing is based on <span className="text-foreground font-semibold">parallel calls</span> — not call volume, not contacts, not campaigns.
              Paid plans are unlimited on calls, contacts, and contact lists.
            </p>
          </div>

          {/* Positioning callout */}
          <div className="max-w-3xl mx-auto mb-14 bg-brand-500/5 border border-brand-500/20 rounded-2xl p-5 text-center">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <span className="text-brand-400 font-semibold">CallsPsy does not sell call minutes.</span>{' '}
              Your SIP provider handles call costs, routes, and minute usage.
              CallsPsy provides the campaign engine, AMD, voicemail drop, live monitoring, analytics, and automation.
            </p>
          </div>

          {/* Plans grid — 3 cols on lg, 2 on md, 1 on sm, scrollable on xs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-12">
            {PLANS.map(plan => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 flex flex-col border transition-all relative ${
                  plan.highlight
                    ? 'border-brand-500 bg-brand-500/5 shadow-lg shadow-brand-500/10'
                    : 'border-border bg-card hover:border-border/80'
                }`}
              >
                {plan.badge && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 gradient-brand text-white text-xs font-semibold px-4 py-1 rounded-full whitespace-nowrap">
                    {plan.badge}
                  </div>
                )}

                <div className="mb-5">
                  <h3 className="text-lg font-bold mb-1">{plan.name}</h3>
                  <p className="text-xs text-muted-foreground mb-4 leading-relaxed">{plan.description}</p>
                  <div className="flex items-baseline gap-1">
                    {plan.price === null ? (
                      <span className="text-3xl font-bold">Custom</span>
                    ) : plan.price === 0 ? (
                      <>
                        <span className="text-3xl font-bold">$0</span>
                        <span className="text-muted-foreground text-sm">/ month</span>
                      </>
                    ) : (
                      <>
                        <span className="text-3xl font-bold">${plan.price}</span>
                        <span className="text-muted-foreground text-sm">/ month</span>
                      </>
                    )}
                  </div>
                </div>

                <ul className="space-y-2.5 flex-1 mb-7">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className={`h-4 w-4 flex-shrink-0 mt-0.5 ${plan.highlight ? 'text-brand-400' : 'text-green-400'}`} />
                      <span className="text-muted-foreground leading-snug">{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={plan.ctaHref}
                  className={`w-full py-3 px-4 rounded-xl font-semibold text-sm text-center transition-all block ${
                    plan.highlight
                      ? 'gradient-brand text-white hover:opacity-90'
                      : plan.id === 'enterprise'
                        ? 'border border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10'
                        : 'border border-border hover:bg-accent'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="max-w-3xl mx-auto">
            <h3 className="text-xl font-bold text-center mb-6">Add-ons</h3>
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              {ADDONS.map((addon, i) => (
                <div
                  key={addon.name}
                  className={`flex items-center justify-between px-5 py-3.5 text-sm ${
                    i < ADDONS.length - 1 ? 'border-b border-border/50' : ''
                  }`}
                >
                  <span className="text-muted-foreground">{addon.name}</span>
                  <span className="font-semibold">{addon.price}</span>
                </div>
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground mt-6">
              Need more concurrency or a custom plan?{' '}
              <Link href="/contact" className="text-brand-400 hover:text-brand-300 transition-colors">
                Contact sales
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────────── */}
      <section className="py-24 bg-card/20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-4">Frequently asked questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, i) => (
              <div key={item.q} className="bg-card border border-border rounded-xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left gap-4"
                >
                  <span className="font-semibold text-sm">{item.q}</span>
                  {openFaq === i
                    ? <Minus className="h-4 w-4 text-brand-400 flex-shrink-0" />
                    : <PlusIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  }
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-4">
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────────────── */}
      <section className="py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-card border border-border rounded-3xl p-12 relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.12),rgba(255,255,255,0))]" />
            <div className="relative">
              <div className="inline-flex items-center gap-2 bg-brand-500/10 border border-brand-500/20 rounded-full px-4 py-1.5 text-sm text-brand-400 mb-6">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Free plan — no card, no expiry</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-4">Ready to start broadcasting?</h2>
              <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
                Get up and running in under 10 minutes. Bring your SIP, import your contacts, and go.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link
                  href="/signup?plan=free"
                  className="gradient-brand text-white px-8 py-3.5 rounded-xl font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-2"
                >
                  Start Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/contact"
                  className="border border-border px-8 py-3.5 rounded-xl font-medium hover:bg-accent transition-all flex items-center justify-center gap-2"
                >
                  <HeadphonesIcon className="h-4 w-4 text-brand-400" />
                  Talk to sales
                </Link>
              </div>
              <p className="text-xs text-muted-foreground mt-6">No credit card · No call limits · Upgrade anytime</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────────────── */}
      <footer className="border-t border-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="h-7 w-7 rounded-lg gradient-brand flex items-center justify-center">
                  <Phone className="h-3.5 w-3.5 text-white" />
                </div>
                <span className="font-bold">CallsPsy</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Bring-your-own-SIP outbound voice campaign platform. Unlimited calls, unlimited contacts.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#features" className="hover:text-foreground transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a></li>
                <li><a href="#demo" className="hover:text-foreground transition-colors">Demo</a></li>
                <li><Link href="/login" className="hover:text-foreground transition-colors">Dashboard</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/contact" className="hover:text-foreground transition-colors">Contact</Link></li>
                <li><a href="mailto:sales@callspsy.com" className="hover:text-foreground transition-colors">Sales</a></li>
                <li><a href="mailto:support@callspsy.com" className="hover:text-foreground transition-colors">Support</a></li>
                <li><Link href="/status" className="hover:text-foreground transition-colors">System Status</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link></li>
                <li><Link href="/gdpr" className="hover:text-foreground transition-colors">GDPR</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>© 2026 CallsPsy. All rights reserved.</span>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-green-400" />
              <span>All systems operational</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
