'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { create } from 'zustand'
import { ScholViewer } from '@/integrations/schol'
import { fetchAfterScripts, OPENING_FILES } from '@/integrations/schol/opening'
import './schol-live.css'

const useLaunch = create(() => ({ href: '/schol/' }))
const setLink = (href: string) => useLaunch.setState({ href })

export function ScholViewerLink({ className, children }: { className: string; children: ReactNode }) {
  const href = useLaunch((s) => s.href)
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

export function ScholLive() {
  useEffect(() => () => setLink('/schol/'), [])
  const [guide, showGuide] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  // The viewer's scripts set off near the window, and its model right behind them.
  useEffect(() => {
    if (!stage.current || typeof IntersectionObserver === 'undefined') return
    let cancel = () => {}
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      cancel = fetchAfterScripts(OPENING_FILES)
    }, { rootMargin: '100% 0px' })
    observer.observe(stage.current)
    return () => {
      observer.disconnect()
      cancel()
    }
  }, [])
  return (
    <>
      <div className="schol-stage" ref={stage}>
        <ScholViewer onViewLinkChange={setLink} />
      </div>
      <figcaption className="schol-guide">
        <div>
          <span>Drag to rotate · Scroll or pinch to zoom</span>
          <button
            type="button"
            aria-controls="schol-controls"
            aria-expanded={guide}
            onClick={() => showGuide(!guide)}
          >
            {guide ? 'Hide controls' : 'Controls guide'}
            <ChevronDown size={16} aria-hidden />
          </button>
        </div>
        <dl id="schol-controls" hidden={!guide}>
          <div>
            <dt>Apply a movement</dt>
            <dd>
              Set a condition, then choose a movement. Switch between Reference and Adjusted to compare
              the same instant. Select the condition above the model to edit it again.
            </dd>
          </div>
          <div>
            <dt>Track a hotspot</dt>
            <dd>
              In Motion, open Foot pressure. Tap a footprint or switch to Feet and tap a coloured area
              under the model. Peak shows the highest pressure at each point. Exposure adds up pressure
              over one cycle. Select a value in Compare both feet to pause at that peak.
            </dd>
          </div>
          <div>
            <dt>Compare fascia strain</dt>
            <dd>
              Open Compare all chains to rank the strain traces for a pinned region. Account for foot
              load adjusts the correlation for the force on that foot. A match can reflect shared timing.
              In Fascia, drag the chart or either load strip to seek. Correlations CSV saves both scores.
            </dd>
          </div>
          <div>
            <dt>Inspect the force estimates</dt>
            <dd>
              Choose Walking, then Gait forces. Select a landing peak to pause the model. Switch to a
              knee, hip or lumbar joint to inspect its load at the same instant. Change compares matching
              frames. Results CSV saves the peaks and Samples CSV saves each frame.
            </dd>
          </div>
          <div>
            <dt>Explore anatomy</dt>
            <dd>
              In Body, open Layers to combine organs. Select a percentage to change opacity, an organ name
              to focus or Fit to reset the view. In Head, try a smile or blink and use Cutaway to see the
              facial muscles.
            </dd>
          </div>
          <div>
            <dt>Save a view</dt>
            <dd>
              Export saves a screenshot or study data. Select a structure to save a transparent PNG or a
              3D model. For fascia traces, select 120 Hz to include every frame in Chart SVG and All CSV.
              Map + traces SVG captures foot pressure and strain together.
            </dd>
          </div>
        </dl>
      </figcaption>
    </>
  )
}
