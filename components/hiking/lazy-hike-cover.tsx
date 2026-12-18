'use client'
import dynamic from 'next/dynamic'

export const LazyHikeCover = dynamic(() => import('./hike-cover').then(m => ({ default: m.HikeCover })))
