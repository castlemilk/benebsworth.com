import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { filesForLink, nameLink, OPENING_FILES, openingScript } from './opening'

const links = ['', '?mode=head&expression=smile', '?movement=walking', '?condition=scoliosis', '?view=heart']

describe('opening a Schol link', () => {
  it('only asks for files the site ships', () => {
    for (const file of [...OPENING_FILES, ...links.flatMap(filesForLink)]) expect(existsSync(`public${file}`), file).toBe(true)
  })

  it('starts nothing extra for the plain page', () => {
    expect(filesForLink('')).toEqual([])
    expect(filesForLink('?mode=head')).toContain('/schol/models/rig/face-binding.bin')
  })

  it('ships a script that stands alone', () => {
    expect(() => new Function(openingScript)).not.toThrow()
    expect(openingScript).not.toContain('</')
  })

  it('names a saved view from its link, and never from odd text in it', () => {
    expect(nameLink('?movement=walking&alignment=scoliosis&thoracic=45')).toBe('walking, scoliosis')
    expect(nameLink('?mode=head&expression=smile')).toBe('smile')
    expect(nameLink('?mode=head')).toBe('the head')
    expect(nameLink('?movement=%3Cimg%3E&time=0.4')).toBe('your last view')
  })
})
