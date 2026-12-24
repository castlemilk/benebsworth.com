import ink from './ink.module.css'

type Sheet = Readonly<Record<string, string>>

/**
 * Class names for the two-inks pages: `cx('t-label wrap')` looks each word up in the
 * page's own CSS module first, then in the shared one. A name found in neither throws
 * in development, so a typo can't pass as an unstyled element.
 */
export const bind = (own: Sheet = {}) => (names: string) =>
  names.split(' ').filter(Boolean).map((name) => {
    const found = [own[name], ink[name]].filter(Boolean)
    if (!found.length && process.env.NODE_ENV === 'development') throw new Error(`No style called "${name}"`)
    return found.join(' ')
  }).join(' ')

export const cx = bind()
