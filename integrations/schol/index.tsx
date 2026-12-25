'use client'

import '@schol/viewer/styles.css'
import { ScholViewer as Viewer, type ScholViewerProps } from '@schol/viewer'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { useTheme } from '@/components/theme/use-theme'
import { LastView, OpeningFigure, OpeningFiles } from './opening-figure'

/** Bind local navigation and the page theme without forking Schol's renderer. */
export function ScholViewer({ theme = 'site', ...props }: ScholViewerProps) {
  const { resolvedTheme } = useTheme()
  const page = props.layout === 'page'
  const plain = !props.initialStudy || props.initialStudy === 'skeleton'
  return (
    <>
      <Viewer
        projectHref="/projects/schol/"
        atlasHref="/vectors/"
        themeControl={theme === 'site' ? <ThemeToggle variant="editorial" /> : undefined}
        {...props}
        theme={theme === 'site' ? resolvedTheme : theme}
      />
      {plain && <OpeningFigure page={page} />}
      {page && <OpeningFiles />}
      {page && <LastView />}
      {/* Chromium can abort the document snapshot when switching between live canvases.
          Mount this rule with Schol so other pages keep their transitions. */}
      <style>{'@view-transition { navigation: none; }'}</style>
    </>
  )
}

export {
  conditionIcon, findStudy, scholStudies, studyHref, studyImage,
  createCondition, conditionHref, conditionSolverVersion, parseCondition,
  conditionProfiles, conditionRanges, evaluateCondition, matchCurveSweeps, compareConditionAngles,
  StudyLibrary,
  type ScholStudy, type StudyId, type ScholTheme, type ScholColorScheme,
  type ConditionState, type ConditionId, type ConditionParameters, type MuscleId,
  type ConditionReport, type SweepMatch, type AngleTrials,
  type ScholViewerProps, type ScholViewerHandle, type StudyLibraryProps,
} from '@schol/viewer'
