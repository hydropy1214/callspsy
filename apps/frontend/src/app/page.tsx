'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Phone, Upload, Radio, BarChart2, Zap, Shield, Headphones,
  Check, ChevronDown, Menu, X, PhoneCall, Users, FileText,
  Webhook, AlertCircle, Play, Globe, Star, Clock, ArrowRight,
  MessageSquare, Cpu, TrendingUp, Voicemail, Mic, Download,
} from 'lucide-react'

// ── Plan definitions ─────────────────────────────────────────────────────────

const PLANS = [
  {
    id: 'trial',
    name: 'Free Trial',
    price: 0,
    period: '3 days',
    badge: null,
    highlight: false,
    description: 'Try every feature free — no credit card needed.',
    cta: 'Start Free Trial',
    ctaHref: '/signup?plan=trial',
    concurrent: 2,
    sipAccounts: 1,
    contacts: '10',
    features: [
      '1 SIP account',
      '2 concurrent calls',
      'Up to 10 contacts',
      'CSV upload',
      'Audio upload',
      'Live campaign monitor',
      'Basic reports',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 49,
    period: '15 days',
    badge: 'Most Popular',
    highlight: true,
    description: 'Best for teams starting regular outbound campaigns.',
    cta: 'Start Starter Plan',
    ctaHref: '/signup?plan=starter',
    concurrent: 10,
    sipAccounts: 5,
    contacts: 'Unlimited',
    features: [
      '5 SIP accounts',
      '10 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Audio library',
      'Answering machine detection',
      'Voicemail drop',
      'Campaign reports + CSV export',
      'Webhooks',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 99,
    period: 'month',
    badge: null,
    highlight: false,
    description: 'For growing teams that need speed and advanced tools.',
    cta: 'Choose Growth',
    ctaHref: '/signup?plan=growth',
    concurrent: 30,
    sipAccounts: 15,
    contacts: 'Unlimited',
    features: [
      '15 SIP accounts',
      '30 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Advanced analytics',
      'Press-1 campaigns',
      'Call quality metrics',
      'Webhooks',
      'Priority support',
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    price: 199,
    period: 'month',
    badge: null,
    highlight: false,
    description: 'High-volume teams with multiple operators.',
    cta: 'Choose Scale',
    ctaHref: '/signup?plan=scale',
    concurrent: 75,
    sipAccounts: -1,
    contacts: 'Unlimited',
    features: [
      'Unlimited SIP accounts',
      '75 concurrent calls',
      'Unlimited contacts',
      'Unlimited campaigns',
      'Advanced reports',
      'Team users',
      'Webhooks + CSV exports',
      'Priority support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: -1,
    period: 'custom',
    badge: null,
    highlight: false,
    description: 'Dedicated infrastructure, white label, custom routing.',
    cta: 'Contact Sales',
    ctaHref: '/contact',
    concurrent: 250,
    sipAccounts: -1,
    contacts: 'Unlimited',
    features: [
      '250+ concurrent calls',
      'Dedicated server option',
      'White label dashboard',
      'Custom SIP routing',
      'Compliance tools',
      'Dedicated support',
    ],
  },
]

// ── FAQ items ─────────────────────────────────────────────────────────────────

const FAQ = [
  {
    q: 'What SIP providers work with CallsPsy?',
    a: 'Any standard SIP trunk — Vonage Edge, Telnyx, Twilio SIP Trunking, Plivo, Bandwidth, Lingo, SignalWire, or your own PBX. If it speaks SIP, it works.',
  },
  {
    q: 'Do you charge per minute?',
    a: 'No. CallsPsy does not charge per minute or per call. Your SIP provider handles call routing and minute costs. CallsPsy charges only for the number of parallel calls you want running simultaneously.',
  },
  {
    q: 'What are concurrent calls?',
    a: 'Concurrent calls are the number of calls running at exactly the same time. 10 concurrent means up to 10 phones are ringing or connected simultaneously. More concurrent calls = faster campaigns.',
  },
  {
    q: 'Is the Free Trial really free?',
    a: 'Yes — 3 days, no credit card required. You get 2 concurrent calls, 1 SIP account, and up to 10 contacts to test the full platform.',
  },
  {
    q: 'What is answering machine detection (AMD)?',
    a: 'AMD analyses the audio at the start of a call to determine if a human or a voicemail machine answered. You can play different audio for each, drop a pre-recorded voicemail, or hang up on machines.',
  },
  {
    q: 'Is CallsPsy self-hostable?',
    a: 'Yes. The full stack is open-source and Docker-based. You can run it on your own server using the one-command setup script. Cloud-managed hosting is also available.',
  },
  {
    q: 'How do I stay compliant with calling laws?',
    a: 'CallsPsy provides the technical infrastructure. Compliance with TCPA, GDPR, DNC lists, and local calling regulations is the user\'s responsibility. We recommend scrubbing your lists against national DNC registries before every campaign.',
  },
]

// ── Use cases ─────────────────────────────────────────────────────────────────

const USE_CASES = [
  { icon: Clock,        title: 'Appointment Reminders',  desc: 'Reduce no-shows by auto-calling patients or customers the day before.' },
  { icon: MessageSquare, title: 'Surveys & Polls',        desc: 'Gather responses at scale using press-1 IVR branching campaigns.' },
  { icon: Globe,        title: 'Political Outreach',      desc: 'Reach voters quickly with compliant informational voice broadcasts.' },
  { icon: Users,        title: 'Customer Follow-up',     desc: 'Re-engage customers after purchases, service calls, or trials.' },
  { icon: AlertCircle,  title: 'Emergency Alerts',       desc: 'Reach your full contact list in minutes for urgent notifications.' },
  { icon: TrendingUp,   title: 'Lead Reactivation',      desc: 'Wake up cold leads in your CRM with a targeted voice touchpoint.' },
]

// ── Features ──────────────────────────────────────────────────────────────────

const FEATURES = [
  { icon: PhoneCall,   title: 'Multiple SIP Accounts',    desc: 'Connect multiple SIP trunks and rotate caller IDs across campaigns.' },
  { icon: Zap,         title: 'Parallel Dialing',          desc: 'Dial up to 250+ numbers simultaneously to finish campaigns in minutes, not hours.' },
  { icon: Cpu,         title: 'Answering Machine Detection', desc: 'AI-powered AMD distinguishes humans from voicemail so you play the right audio every time.' },
  { icon: Voicemail,   title: 'Voicemail Drop',            desc: 'Automatically leave a pre-recorded message when a machine answers, without tying up your agent.' },
  { icon: Radio,       title: 'Press-1 Campaigns',         desc: 'Capture live transfers — callers who press 1 are connected to your team or a custom action.' },
  { icon: BarChart2,   title: 'Live Monitor',              desc: 'Watch every active call in real time. See AMD results, answer rates, and active channels as they happen.' },
  { icon: Upload,      title: 'CSV Import / Export',       desc: 'Upload any CSV. Phones are validated, deduplicated, and formatted automatically. Download results any time.' },
  { icon: Webhook,     title: 'Webhooks',                  desc: 'Push call events to your CRM, Zapier, or any HTTP endpoint the moment a call answers or completes.' },
  { icon: FileText,    title: 'Reports & Analytics',       desc: 'Answer rates, human vs machine breakdown, avg duration, call quality MOS score, and per-campaign exports.' },
]

// ── Component ─────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">

      {/* ── Navbar ── */}
      <nav className="sticky top-0 z-50 border-b border-white/5 bg-[#0a0a0f]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <span className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <Phone className="w-4 h-4 text-white" />
            </span>
            CallsPsy
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-7 text-sm text-white/60">
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link href="/login" className="text-sm text-white/70 hover:text-white px-3 py-2 transition-colors">
              Sign In
            </Link>
            <Link href="/signup?plan=trial" className="text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg transition-colors">
              Start Free
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button className="md:hidden p-2" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/5 bg-[#0a0a0f] px-4 py-4 space-y-3">
            {['#how-it-works', '#features', '#pricing', '#faq'].map((href) => (
              <a key={href} href={href} className="block text-sm text-white/70 hover:text-white py-1.5" onClick={() => setMobileOpen(false)}>
                {href.replace('#', '').replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase())}
              </a>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Link href="/login" className="text-sm text-center py-2.5 border border-white/10 rounded-lg hover:bg-white/5">Sign In</Link>
              <Link href="/signup?plan=trial" className="text-sm font-medium text-center py-2.5 bg-blue-600 rounded-lg hover:bg-blue-500">Start Free Trial</Link>
            </div>
          </div>
        )}
      </nav>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden pt-20 pb-24 px-4 sm:px-6">
        {/* Background glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-blue-600/10 rounded-full blur-[120px]" />
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 border border-blue-500/30 bg-blue-500/10 text-blue-300 text-xs font-medium px-3 py-1.5 rounded-full mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Bring Your Own SIP — No Per-Minute Markup
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold leading-tight tracking-tight mb-6">
            Outbound Voice Campaigns<br />
            <span className="text-blue-400">With Your Own SIP Trunk</span>
          </h1>

          <p className="text-lg sm:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
            Connect Twilio, Telnyx, Vonage, Plivo, Bandwidth, or any SIP provider.
            Upload contacts and audio, launch campaigns, monitor calls live, and pay only
            for the dialing power you need.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/signup?plan=trial"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-7 py-3.5 rounded-xl transition-all text-base"
            >
              <Play className="w-4 h-4" />
              Start 3-Day Free Trial
            </Link>
            <a
              href="#pricing"
              className="w-full sm:w-auto flex items-center justify-center gap-2 border border-white/15 hover:bg-white/5 text-white/80 hover:text-white font-medium px-7 py-3.5 rounded-xl transition-all text-base"
            >
              View Pricing <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          {/* Trust strip */}
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-white/40">
            {[
              'Bring your own SIP',
              'No per-minute markup',
              'Real-time call monitoring',
              'Answering machine detection',
              'Self-hosted or cloud-ready',
            ].map(t => (
              <span key={t} className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-blue-400" /> {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Logo / provider strip ── */}
      <section className="border-y border-white/5 bg-white/[0.02] py-5 px-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-center text-xs text-white/30 uppercase tracking-widest mb-5">
            Works with any SIP provider
          </p>
          <div className="flex flex-wrap justify-center items-center gap-6 sm:gap-10">
            {['Vonage Edge', 'Twilio SIP', 'Telnyx', 'Plivo', 'Bandwidth', 'SignalWire', 'Lingo', 'Custom PBX'].map(p => (
              <span key={p} className="text-sm text-white/30 font-medium hover:text-white/60 transition-colors">
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">How It Works</h2>
            <p className="text-white/50 text-lg">Launch your first campaign in under 5 minutes.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { step: '01', icon: Shield,     title: 'Connect SIP',     desc: 'Paste your SIP credentials. CallsPsy verifies registration in seconds.' },
              { step: '02', icon: Upload,     title: 'Upload Contacts', desc: 'Import any CSV. Phones are validated and deduped automatically.' },
              { step: '03', icon: Mic,        title: 'Upload Audio',    desc: 'Upload your MP3 or WAV message. Preview it in-browser.' },
              { step: '04', icon: Play,       title: 'Launch Campaign', desc: 'Set concurrency and call rate, then hit Start.' },
              { step: '05', icon: BarChart2,  title: 'Track Results',   desc: 'Watch live stats and download full per-call reports.' },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="relative bg-white/[0.03] border border-white/8 rounded-2xl p-5 hover:bg-white/[0.05] transition-colors">
                <div className="text-xs font-bold text-blue-400/60 mb-3">{step}</div>
                <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/20 flex items-center justify-center mb-3">
                  <Icon className="w-4.5 h-4.5 text-blue-400" />
                </div>
                <h3 className="font-semibold text-sm mb-1">{title}</h3>
                <p className="text-xs text-white/45 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-20 px-4 sm:px-6 bg-white/[0.02] border-y border-white/5">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">Everything You Need</h2>
            <p className="text-white/50 text-lg">Built for compliant, high-volume outbound voice.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-[#0d0d14] border border-white/8 rounded-2xl p-5 hover:border-blue-500/25 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/20 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <h3 className="font-semibold mb-2">{title}</h3>
                <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-5">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">Simple, Transparent Pricing</h2>
            <p className="text-white/50 text-lg max-w-xl mx-auto">
              Pay for parallel dialing power. All paid plans include unlimited contacts, campaigns, and calls.
            </p>
          </div>

          <div className="text-center mb-12">
            <span className="inline-flex items-center gap-1.5 text-xs text-white/35 border border-white/10 rounded-full px-3 py-1.5">
              <Globe className="w-3 h-3" /> Your SIP provider handles call minutes. We charge only for platform access.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`relative rounded-2xl border p-5 flex flex-col ${
                  plan.highlight
                    ? 'bg-blue-600/10 border-blue-500 shadow-xl shadow-blue-500/10'
                    : 'bg-white/[0.025] border-white/10 hover:border-white/20'
                } transition-all`}
              >
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-blue-600 text-white text-[11px] font-bold px-3 py-1 rounded-full whitespace-nowrap">
                      ★ {plan.badge}
                    </span>
                  </div>
                )}

                <div className="mb-5">
                  <h3 className="font-bold text-base mb-1">{plan.name}</h3>
                  <div className="flex items-baseline gap-1 mb-1">
                    {plan.price === -1 ? (
                      <span className="text-2xl font-bold text-white/70">Custom</span>
                    ) : plan.price === 0 ? (
                      <span className="text-3xl font-bold">Free</span>
                    ) : (
                      <>
                        <span className="text-3xl font-bold">${plan.price}</span>
                        <span className="text-white/40 text-sm">/ {plan.period}</span>
                      </>
                    )}
                  </div>
                  {plan.price !== -1 && plan.price !== 0 && (
                    <p className="text-xs text-white/40">{plan.period === 'month' ? 'billed monthly' : `one-time for ${plan.period}`}</p>
                  )}
                  {plan.price === 0 && (
                    <p className="text-xs text-white/40">valid for {plan.period}</p>
                  )}
                  <p className="text-xs text-white/50 mt-2 leading-relaxed">{plan.description}</p>
                </div>

                {/* Key stats */}
                <div className="grid grid-cols-2 gap-1.5 mb-4">
                  <div className="bg-white/5 rounded-lg px-2 py-2 text-center">
                    <p className="text-sm font-bold text-white">
                      {plan.concurrent === 250 ? '250+' : plan.concurrent}
                    </p>
                    <p className="text-[10px] text-white/40">concurrent</p>
                  </div>
                  <div className="bg-white/5 rounded-lg px-2 py-2 text-center">
                    <p className="text-sm font-bold text-white">
                      {plan.sipAccounts === -1 ? '∞' : plan.sipAccounts}
                    </p>
                    <p className="text-[10px] text-white/40">SIP accounts</p>
                  </div>
                  <div className="col-span-2 bg-white/5 rounded-lg px-2 py-2 text-center">
                    <p className="text-sm font-bold text-white">{plan.contacts}</p>
                    <p className="text-[10px] text-white/40">contacts</p>
                  </div>
                </div>

                {/* Features */}
                <ul className="space-y-2 mb-5 flex-1">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-xs">
                      <Check className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${plan.highlight ? 'text-blue-300' : 'text-green-400'}`} />
                      <span className="text-white/60">{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={plan.ctaHref}
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold text-center block transition-all ${
                    plan.highlight
                      ? 'bg-blue-600 hover:bg-blue-500 text-white'
                      : plan.id === 'enterprise'
                        ? 'border border-white/20 text-white/70 hover:bg-white/5'
                        : plan.id === 'trial'
                          ? 'border border-blue-500/40 text-blue-300 hover:bg-blue-500/10'
                          : 'border border-white/15 text-white/70 hover:bg-white/5'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="mt-10 bg-white/[0.025] border border-white/8 rounded-2xl p-6">
            <h3 className="font-semibold mb-4 text-sm text-white/70 uppercase tracking-wide">Add-ons</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: '+25 concurrent calls', price: '$49/mo' },
                { label: '+50 concurrent calls', price: '$89/mo' },
                { label: '+100 concurrent calls', price: '$149/mo' },
                { label: 'White label', price: '$199/mo' },
                { label: 'Custom domain', price: '$49/mo' },
                { label: 'Call recording', price: '$49/mo' },
                { label: 'Compliance tools', price: '$99/mo' },
                { label: 'Dedicated server', price: 'Custom' },
              ].map(a => (
                <div key={a.label} className="bg-white/5 rounded-xl p-3">
                  <p className="text-xs text-white/60 mb-0.5">{a.label}</p>
                  <p className="text-sm font-semibold text-blue-300">{a.price}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Compliance note */}
          <p className="mt-8 text-center text-xs text-white/25 max-w-2xl mx-auto leading-relaxed">
            CallsPsy is built for compliant outbound communication. Users are responsible for following
            TCPA, GDPR, DNC, consent, and local calling regulations before launching any campaign.
          </p>
        </div>
      </section>

      {/* ── Why CallsPsy ── */}
      <section className="py-20 px-4 sm:px-6 bg-white/[0.02] border-y border-white/5">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">Why CallsPsy</h2>
            <p className="text-white/50 text-lg">Built differently from traditional dialers.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Shield,
                title: 'Your SIP, Your Cost',
                desc: 'You own the SIP relationship. No per-minute markup, no call volume caps, no hidden fees. Your SIP provider\'s rates are your rates.',
              },
              {
                icon: Zap,
                title: 'Scales Instantly',
                desc: 'Add more concurrent calls with a plan upgrade, not a hardware purchase. Start at 2 and scale to 250+ without touching infrastructure.',
              },
              {
                icon: Download,
                title: 'Full Data Ownership',
                desc: 'Export everything — contacts, call logs, analytics. Self-host on your own server or use our cloud. You keep your data.',
              },
              {
                icon: Cpu,
                title: 'Real AMD — Not Basic Tone Detection',
                desc: 'Our answering machine detection analyses actual audio patterns, not just beep tones. Significantly lower false-positive rates.',
              },
              {
                icon: Globe,
                title: 'Works Globally',
                desc: 'Connect any SIP trunk for any country. Run campaigns in the US, EU, LATAM, or anywhere your SIP provider supports.',
              },
              {
                icon: Star,
                title: 'Complete Reporting',
                desc: 'Per-call outcomes, answer rates, human vs machine breakdown, call quality MOS scores, and full CSV exports for every campaign.',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-4">
                <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold mb-1.5 text-sm">{title}</h3>
                  <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Use Cases ── */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">Built For Many Use Cases</h2>
            <p className="text-white/50 text-lg">Any time you need to reach a list of people by voice, at scale.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {USE_CASES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white/[0.025] border border-white/8 rounded-2xl p-5 hover:border-blue-500/20 transition-colors">
                <div className="w-9 h-9 rounded-xl bg-blue-600/15 border border-blue-500/20 flex items-center justify-center mb-3">
                  <Icon className="w-4.5 h-4.5 text-blue-400" />
                </div>
                <h3 className="font-semibold mb-1.5 text-sm">{title}</h3>
                <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="py-20 px-4 sm:px-6 bg-white/[0.02] border-y border-white/5">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-3">Frequently Asked Questions</h2>
          </div>

          <div className="space-y-2">
            {FAQ.map((item, i) => (
              <div key={i} className="border border-white/8 rounded-2xl overflow-hidden">
                <button
                  className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/[0.025] transition-colors"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span className="font-medium text-sm pr-4">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-white/40 flex-shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-4">
                    <p className="text-sm text-white/55 leading-relaxed">{item.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center mx-auto mb-6">
            <Phone className="w-7 h-7 text-blue-400" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            Ready to Run Your First Campaign?
          </h2>
          <p className="text-white/55 text-lg mb-8">
            Connect your SIP account and launch in minutes.<br />
            3-day free trial. No credit card required.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup?plan=trial"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-8 py-3.5 rounded-xl transition-all text-base"
            >
              <Play className="w-4 h-4" />
              Start Free Trial
            </Link>
            <Link
              href="/contact"
              className="w-full sm:w-auto flex items-center justify-center gap-2 border border-white/15 hover:bg-white/5 text-white/70 hover:text-white font-medium px-8 py-3.5 rounded-xl transition-all text-base"
            >
              <Headphones className="w-4 h-4" />
              Talk to Sales
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/5 bg-white/[0.01] py-10 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-8">
            <Link href="/" className="flex items-center gap-2 font-bold">
              <span className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center">
                <Phone className="w-3.5 h-3.5 text-white" />
              </span>
              CallsPsy
            </Link>
            <div className="flex flex-wrap gap-5 text-sm text-white/40">
              <Link href="/privacy" className="hover:text-white/70 transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-white/70 transition-colors">Terms of Service</Link>
              <Link href="/gdpr" className="hover:text-white/70 transition-colors">GDPR</Link>
              <Link href="/contact" className="hover:text-white/70 transition-colors">Contact</Link>
            </div>
          </div>

          <div className="border-t border-white/5 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/25">
            <span>© {new Date().getFullYear()} CallsPsy. MIT License.</span>
            <span className="max-w-md text-right leading-relaxed">
              Users are responsible for TCPA, GDPR, DNC, and local calling compliance.
            </span>
          </div>
        </div>
      </footer>

    </div>
  )
}
