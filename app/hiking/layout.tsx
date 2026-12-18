import type { ReactNode } from 'react'

export default function HikingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://storage.googleapis.com" />
      <link rel="dns-prefetch" href="https://storage.googleapis.com" />
      {children}
    </>
  )
}
