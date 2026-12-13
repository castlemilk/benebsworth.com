import styles from './brand-screens.module.css'

// BrandBrain’s own public identity, documented at brandbrain.dev/design-system.
const colours = [
  ['Paper', '#F8F6FC'],
  ['Ink', '#251B3B'],
  ['Violet', '#8553E5'],
  ['Action', '#7041C5'],
]

export function BrandScreens() {
  return (
    <section className={styles.screens} aria-labelledby="brand-screens">
      <div className={styles.heading}>
        <p>BrandBrain.dev · Screen captures</p>
        <h2 id="brand-screens">From captured screens to a design system</h2>
      </div>
      <div className={styles.views} role="group" aria-labelledby="brand-screens">
        <input type="radio" name="brand-screen-view" id="brand-view-pages" defaultChecked aria-controls="brand-views" />
        <label htmlFor="brand-view-pages">Desktop &amp; mobile</label>
        <div id="brand-views" className={styles.panel} role="group" aria-label="BrandBrain homepage captures">
          <div className={styles.capture}>
            <span>Desktop <small>1280 × 900</small></span>
            <img width={1280} height={900} loading="lazy" src="/projects/brandbrain-desktop.webp"
              alt="BrandBrain’s desktop homepage places the search box beside a violet brain illustration." />
          </div>
          <div className={styles.capture}>
            <span>Mobile <small>390 × 844</small></span>
            <img width={390} height={844} loading="lazy" src="/projects/brandbrain-mobile.webp"
              alt="On mobile, the same search box sits above the illustration and the navigation collapses into a menu." />
          </div>
          <p>Compare the same page at two widths. On mobile, the search box stays in view and the artwork moves below it. The type, colour and mark still identify <a href="https://brandbrain.dev/">BrandBrain</a>.</p>
        </div>

        <input type="radio" name="brand-screen-view" id="brand-view-tokens" aria-controls="brand-tokens" />
        <label htmlFor="brand-view-tokens">Design system</label>
        <div id="brand-tokens" className={styles.panel} role="group" aria-label="BrandBrain design tokens">
          <div className={styles.capture}>
            <span>Identity guidelines <small>1280 × 900</small></span>
            <img width={1280} height={900} loading="lazy" src="/projects/brandbrain-system.webp"
              alt="BrandBrain’s design system shows the mark on light and dark surfaces and links to its component guidelines." />
          </div>
          <div className={styles.tokens}>
            <div>
              <strong>Colour roles</strong>
              <ul>
                {colours.map(([role, value]) => (
                  <li key={role}><i style={{ backgroundColor: value }} />{role}<code>{value}</code></li>
                ))}
              </ul>
            </div>
            <div><strong>Typography</strong>Geist and Geist Mono</div>
            <div><strong>Spacing</strong>4 px base unit</div>
            <div><strong>Corner radius</strong>10 px controls · 20 px cards</div>
          </div>
          <p>BrandBrain uses two violets. The mark uses the brighter shade, while buttons and links use a darker shade for contrast on light surfaces. <a href="https://brandbrain.dev/design-system">Explore the design system</a></p>
        </div>
      </div>
    </section>
  )
}
