import skylines from './hiking-skylines.json'
import type { Place } from '@/lib/ink/sun'

export type Point = [x: number, y: number]

/**
 * How each completed walk is shown on /hiking/: a photograph cut along its own skyline and
 * the walk's public coordinates, which are used only to place the sun. `cut` names the class in
 * components/ink/skylines.module.css; trace a new photograph with scripts/ink-skylines.py.
 */
export const walks: Record<string, { cut: keyof typeof skylines; caption: string; place: Place; /** Where the name breaks at display size. */ title?: string }> = {
  'dolomites-alta-via-1': { cut: 'alta-via-last-light', caption: 'Last light on the pale walls', place: { lat: 46.694, lon: 12.085, tz: 'Europe/Rome' } },
  'larapinta-trail': { cut: 'larapinta-red-ridge-dawn', caption: 'Red ridgeline at first light', place: { lat: -23.58, lon: 132.57, tz: 'Australia/Darwin' } },
  'overland-track': { cut: 'overland-ronny-creek', caption: 'Ronny Creek', place: { lat: -41.637, lon: 145.949, tz: 'Australia/Hobart' } },
  'haute-route': { cut: 'haute-route-louvie', caption: 'Lac de Louvie', place: { lat: 46.06, lon: 7.3, tz: 'Europe/Zurich' }, title: 'Walker’s\nHaute Route' },
}

/** The same skyline as a line to draw, in units of the photograph's width. */
export const skylineOf = (slug: string) => skylines[walks[slug].cut] as Point[]

/** Names on the index line have to fit the length of their own walk. */
export const SHORT_NAME: Record<string, string> = {
  'larapinta-trail': 'Larapinta', 'overland-track': 'Overland', 'haute-route': 'Haute Route', 'inca-trail': 'Inca',
  'tour-du-mont-blanc': 'Mont Blanc', 'everest-base-camp': 'Everest', 'torres-del-paine-o': 'Torres del Paine', kungsleden: 'Kungsleden',
}

/** A generated engraving for each planned walk, until there is a photograph. */
export const engravingOf = (slug: string) => `/hiking/engravings/${slug.replace(/-o$/, '')}`
