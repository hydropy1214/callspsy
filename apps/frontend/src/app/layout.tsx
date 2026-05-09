import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: { default: 'CallsPsy', template: '%s | CallsPsy' },
  description: 'CallsPsy — Cloud outbound SIP voice broadcasting platform. Launch voice campaigns at scale with direct SIP, AMD detection, and real-time analytics.',
  keywords: ['SIP', 'voice broadcasting', 'outbound calling', 'campaign management', 'CallsPsy', 'auto dialer', 'AMD'],
  metadataBase: new URL('https://callspsy.com'),
  openGraph: {
    title: 'CallsPsy — Cloud SIP Voice Broadcasting',
    description: 'Launch outbound voice campaigns at scale with direct SIP protocol. No telecom APIs, no middlemen.',
    url: 'https://callspsy.com',
    siteName: 'CallsPsy',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CallsPsy — Cloud SIP Voice Broadcasting',
    description: 'Launch outbound voice campaigns at scale with direct SIP protocol.',
  },
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg', apple: '/favicon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
