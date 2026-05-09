export default function PrivacyPage() {
  return (
    <div className="prose prose-invert max-w-none">
      <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
      <p className="text-muted-foreground text-sm mb-8">Last updated: May 2026</p>
      <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Data We Collect</h2>
          <p>We collect your email address, name, and account credentials. SIP passwords are encrypted at rest with AES-256 and never exposed in API responses or logs.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">How We Use Your Data</h2>
          <p>Your data is used solely to operate the CallsPsy platform. We do not sell your data to third parties. Contact lists uploaded by you remain your property.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Data Retention</h2>
          <p>Campaign data and call logs are retained for 90 days after account cancellation. You may request deletion at any time by contacting support@callspsy.com.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Contact</h2>
          <p>For privacy inquiries, email <a href="mailto:privacy@callspsy.com" className="text-brand-400 hover:text-brand-300">privacy@callspsy.com</a>.</p>
        </section>
      </div>
    </div>
  )
}
