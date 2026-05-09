export default function GdprPage() {
  return (
    <div className="prose prose-invert max-w-none">
      <h1 className="text-3xl font-bold mb-2">GDPR Compliance</h1>
      <p className="text-muted-foreground text-sm mb-8">Last updated: May 2026</p>
      <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Data Controller</h2>
          <p>If you are in the EU/EEA, CallsPsy acts as a data processor for the contact data you upload. You are the data controller and are responsible for having a lawful basis for processing the personal data of your contacts.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Your Rights</h2>
          <p>EU residents have the right to access, correct, and delete their personal data. To exercise these rights, contact privacy@callspsy.com.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Data Transfers</h2>
          <p>Data is processed on servers in the EU and US. Cross-border transfers are covered by Standard Contractual Clauses.</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-foreground mb-2">Contact</h2>
          <p>DPO inquiries: <a href="mailto:privacy@callspsy.com" className="text-brand-400 hover:text-brand-300">privacy@callspsy.com</a>.</p>
        </section>
      </div>
    </div>
  )
}
