export default function TermsPage() {
  return (
    <div className="prose prose-invert max-w-none">
      <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
      <p className="text-muted-foreground text-sm mb-8">Last updated: May 2026</p>
      <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Use of Service</h2>
          <p>CallsPsy provides a voice campaign platform. You are responsible for compliance with all applicable laws including TCPA, GDPR, and local telemarketing regulations. CallsPsy does not provide legal advice.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Acceptable Use</h2>
          <p>You may not use CallsPsy for illegal robocalling, spam, harassment, or any purpose that violates applicable law. Accounts found in violation will be terminated without refund.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Billing</h2>
          <p>Subscriptions are billed monthly. Cancellation takes effect at end of billing period. No refunds for partial months.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Contact</h2>
          <p>Questions? Email <a href="mailto:legal@callspsy.com" className="text-brand-400 hover:text-brand-300">legal@callspsy.com</a>.</p>
        </section>
      </div>
    </div>
  )
}
