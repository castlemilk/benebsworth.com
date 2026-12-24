/** Vitest's jsdom environment leaves its instance here; `document.defaultView` is Vitest's own global instead. */
declare const jsdom: { window: Window }

/**
 * Parse an SVG in jsdom without keeping it for ever.
 *
 * jsdom gives every document its own selector engine, which adds listeners to the shared window for
 * :hover and :focus and never takes them off. A suite that queries thousands of drawings then keeps them
 * all, and its worker runs out of memory. Parsed drawings are never hovered, so skip those listeners.
 */
export function parseSvg(svg: string): Document {
  const { window } = jsdom
  const own = Object.getOwnPropertyDescriptor(window, 'addEventListener')
  window.addEventListener = () => {}
  try {
    return new DOMParser().parseFromString(svg, 'image/svg+xml')
  } finally {
    if (own) Object.defineProperty(window, 'addEventListener', own)
    else Reflect.deleteProperty(window, 'addEventListener')
  }
}
