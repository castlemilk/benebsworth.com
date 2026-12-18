import type { ReactNode } from 'react'
import { preload } from 'react-dom'
import './study.css'

export default function StudyLayout({ children }: { children: ReactNode }) {
  preload('/fonts/editorial/caveat-latin.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  return children
}
