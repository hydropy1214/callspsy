'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Phone, Mail, ArrowLeft, Send, Loader2, CheckCircle2 } from 'lucide-react'

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.message) {
      setError('Please fill in all required fields.')
      return
    }
    setError('')
    setLoading(true)
    // In production this would POST to a contact endpoint or mailto
    await new Promise(r => setTimeout(r, 1200))
    setLoading(false)
    setSent(true)
  }

  const inputCls = "w-full px-4 py-3 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-muted-foreground transition-colors"

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="border-b border-border/50 sticky top-0 z-50 bg-background/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg gradient-brand flex items-center justify-center">
              <Phone className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg">CallsPsy</span>
          </Link>
          <Link href="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid lg:grid-cols-2 gap-16">
          {/* Left */}
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold mb-4">Talk to sales</h1>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Need a custom plan, 250+ parallel calls, white-label, or dedicated infrastructure?
              We&apos;ll get back to you within one business day.
            </p>
            <div className="space-y-5">
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-xl bg-brand-500/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="h-5 w-5 text-brand-400" />
                </div>
                <div>
                  <div className="font-semibold text-sm mb-1">Email sales</div>
                  <a href="mailto:sales@callspsy.com" className="text-brand-400 hover:text-brand-300 text-sm transition-colors">
                    sales@callspsy.com
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-xl bg-brand-500/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="h-5 w-5 text-brand-400" />
                </div>
                <div>
                  <div className="font-semibold text-sm mb-1">General support</div>
                  <a href="mailto:support@callspsy.com" className="text-brand-400 hover:text-brand-300 text-sm transition-colors">
                    support@callspsy.com
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-10 bg-card border border-border rounded-2xl p-6">
              <h3 className="font-semibold mb-4">Enterprise includes</h3>
              <ul className="space-y-2.5">
                {[
                  '250+ parallel calls',
                  'Dedicated infrastructure',
                  'White-label dashboard',
                  'Custom domain',
                  'Custom SIP routing',
                  'Compliance review',
                  'Dedicated support',
                  'Custom integrations',
                ].map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-brand-400 flex-shrink-0" />
                    <span className="text-muted-foreground">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Form */}
          <div>
            {sent ? (
              <div className="bg-card border border-border rounded-2xl p-10 text-center h-full flex flex-col items-center justify-center gap-4">
                <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-green-400" />
                </div>
                <h2 className="text-2xl font-bold">Message sent!</h2>
                <p className="text-muted-foreground text-sm max-w-xs">
                  We&apos;ll get back to you at <strong>{form.email}</strong> within one business day.
                </p>
                <Link href="/" className="mt-4 text-brand-400 hover:text-brand-300 text-sm transition-colors">
                  Back to home →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-card border border-border rounded-2xl p-8 space-y-5">
                <h2 className="text-xl font-semibold mb-2">Send us a message</h2>

                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400">
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Name *</label>
                    <input value={form.name} onChange={set('name')} placeholder="Your name" className={inputCls} required />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Email *</label>
                    <input type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" className={inputCls} required />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Company</label>
                  <input value={form.company} onChange={set('company')} placeholder="Company name (optional)" className={inputCls} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">What do you need? *</label>
                  <textarea
                    value={form.message}
                    onChange={set('message')}
                    placeholder="Tell us about your use case, volume, and any specific requirements..."
                    rows={5}
                    className={`${inputCls} resize-none`}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !form.name || !form.email || !form.message}
                  className="w-full gradient-brand text-white py-3 rounded-xl font-semibold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {loading ? 'Sending…' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
