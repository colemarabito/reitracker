import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Real Estate Portfolio Tracker | Zillow Zestimates',
  description: 'Track your real estate portfolio with live Zillow Zestimates, cash flow analysis, and investment metrics',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
