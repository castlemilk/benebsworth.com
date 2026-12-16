import type { Metadata } from 'next'
import { ScholViewer } from '@/integrations/schol'

export const metadata: Metadata = {
  title: 'Schol · Interactive human anatomy',
  description: 'Explore human anatomy in 3D. Adjust a spinal curve, study scapular winging, follow a smile or isolate an organ.',
  alternates: { canonical: '/schol/' },
}

export default function AnatomyPage() {
  return <ScholViewer layout="page" />
}
