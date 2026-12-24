import { useId, type CSSProperties, type ReactNode } from 'react'

/** Spot-colour prints. The same geometry is used at both scales, without
 * loading raster thumbnails or a second copy of the interactive project. */
const paper = 'var(--bg)'
const ink = 'currentColor'
const red = 'var(--print-accent)'
type Screens = { fine: string; shadow: string; hatch: string; large: boolean }

/** At landing-page size a print is cropped to its ink and its halftone is finer. */
const LARGE: Record<string, { box: string; screen?: number }> = {
  schol: { box: '70 8 290 238', screen: 0.72 },
  micropod: { box: '43 26 274 220', screen: 0.86 },
  paprika: { box: '33 12 300 230' },
  cuttlefish: { box: '21 18 300 230' },
  loom: { box: '24 10 308 236' },
}

function series(count: number, mark: (i: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => mark(i))
}

function micropod(t: Screens) {
  const plate = (y: number) => (
    <g transform={`translate(0 ${y})`}>
      <path d="M44 99v13l136 67 136-67V99Z" fill={ink} />
      <path d="M180 166v13l136-67V99Z" fill={t.shadow} />
      <path d="M44 99l136-67 136 67-136 67Z" fill={paper} />
      <path d="M60 99l120-59 120 59-120 59Z" fill={t.fine} strokeWidth=".8" />
      {series(8, (i) => (
        <path key={i} d={`M${60 + i * 9} ${111 + i * 4.45}v4`} stroke={paper} />
      ))}
    </g>
  )
  return (
    <>
      {plate(65)}
      {plate(33)}
      <g data-lift="">
        {plate(1)}
        <path d="M113 79l60-29 77 37v24l-60 30-77-38Z" fill={ink} stroke="none" opacity=".18" />
        <path fill={red} d="M105 61l70-34 70 34v39l-70 34-70-34Z" />
        <path d="M105 61l70 35 70-35m-70 35v38" />
        <path d="M175 96l70-35v39l-70 34Z" fill={ink} opacity=".55" />
        {series(7, (i) => (
          <path key={i} strokeWidth="2.5" d={`M${114 + i * 8.6} ${72 + i * 4.2}v25m${122 - i * 17.2} -25v25`} />
        ))}
        {series(9, (i) => (
          <path key={i} stroke={paper} strokeWidth="1.4" d={`M${119 + i * 7} ${61 - i * 3.4}l56 27.5`} />
        ))}
      </g>
    </>
  )
}

function paprika(t: Screens) {
  const unit = (x: number, y: number, accent = false) => (
    <g key={x + '-' + y} transform={`translate(${x} ${y})`} data-lift={accent ? '' : undefined}>
      <path d="M0-36l40 20v42L0 46l-40-20v-42Z" fill={accent ? red : paper} />
      <path d="M0 4l40-20v42L0 46Z" fill={accent ? ink : t.shadow} opacity={accent ? 0.55 : 1} />
      <path d="M-40-16L0 4v42l-40-20Z" fill={accent ? 'none' : t.fine} />
      <path d="M-14-16l14-7 14 7-14 7Z" fill={ink} />
    </g>
  )
  return (
    <>
      <g strokeDasharray="3 4">
        <path d="M77 67l103-51 103 51v110l-103 52-103-52Z" />
      </g>
      <path d="M77 68l206 104m-206 0L283 68M180 16v217" strokeWidth="3" />
      {unit(130, 53)}
      {unit(230, 53)}
      {unit(74, 121)}
      {unit(286, 121)}
      {unit(130, 188)}
      {unit(230, 188)}
      {unit(180, 118, true)}
      {/* A second impression in red waits on each unit until the release reaches it. */}
      {t.large && <g data-rest="">
        {[[130, 53], [230, 53], [286, 121], [230, 188], [130, 188], [74, 121]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`} style={{ '--i': i } as CSSProperties}>
            <path d="M0-36l40 20v42L0 46l-40-20v-42Z" fill={red} />
            <path d="M0 4l40-20v42L0 46Z" fill={ink} opacity=".55" />
            <path d="M-40-16L0 4v42" />
            <path d="M-14-16l14-7 14 7-14 7Z" fill={ink} />
          </g>
        ))}
      </g>}
    </>
  )
}

function cuttlefish(t: Screens) {
  const arms =
    'M105 105C65 96 98 48 62 53S53 97 32 85M112 104C60 118 37 68 17 116M113 115C76 111 86 152 55 133S33 117 19 141M108 123C92 138 119 171 87 182S27 158 19 186M123 136Q144 161 131 190T163 207M116 136Q130 149 109 169T100 210'
  return (
    <g transform="rotate(-23 180 130)">
      <path
        fill={t.shadow}
        d="M137 86Q138 64 157 68Q170 49 193 57Q207 43 224 54Q244 41 257 56Q278 53 288 63Q323 66 317 92Q330 109 315 124Q310 142 282 139Q267 159 246 150Q232 160 216 150Q191 165 181 149Q160 154 149 138Z"
      />
      <path fill={paper} d="M140 86Q220 35 316 95Q243 165 142 136Z" />
      {series(22, (i) => (
        <path
          key={i}
          strokeWidth={i > 16 ? 1.8 : 1}
          d={`M143 ${88 + i * 2.15} Q${208 + i} ${38 + i * 5.2} 315 95`}
        />
      ))}
      <path fill={t.fine} d="M144 88Q110 71 97 100Q84 139 137 147Q177 132 144 88Z" />
      <g strokeWidth="8">
        <path d={arms} />
      </g>
      <g stroke={paper} strokeWidth="2">
        <path d={arms} />
      </g>
      <circle cx="133" cy="111" r="17" fill={paper} />
      <circle cx="133" cy="111" r="11" fill={red} />
      <path d="M124 110q4 7 9 0t9 1" strokeWidth="4" />
      <path data-lift="" pathLength={1} d="M45 164q21-6 31-1 24 14 36-29" stroke={red} strokeWidth="4" />
    </g>
  )
}

function loom() {
  return (
    <>
      {series(33, (i) => (
        <path
          key={i}
          strokeWidth={i % 8 === 0 ? 2.4 : 1.1}
          d={`M32 ${74 + i * 3} C120 ${275 - i * 7},239 ${-92 + i * 10},324 ${127 - i * 2}`}
        />
      ))}
      {series(27, (i) => (
        <path
          key={i}
          strokeWidth="1.05"
          d={`M32 ${130 - i * 2} C153 ${-105 + i * 7} 188 ${280 - i * 2} 324 ${131 + i * 2}`}
        />
      ))}
      <path d="M32 104L123 56 222 179 324 92M32 164L108 194 235 63 324 177" strokeDasharray="3 4" />
      {[
        [32, 104],
        [32, 164],
        [123, 56],
        [222, 179],
        [324, 92],
        [108, 194],
        [235, 63],
        [324, 177],
      ].map(([x, y]) => (
        <circle key={x + '-' + y} cx={x} cy={y} r="7" fill={paper} strokeWidth="3" />
      ))}
      <g data-lift="">
        <circle cx="175" cy="122" r="19" fill={red} stroke={paper} strokeWidth="6" />
      </g>
    </>
  )
}

function schol(t: Screens) {
  // Posterior arches, vertebrae and the nearer arcs are separate print layers.
  const widths = [53, 73, 89, 99, 105, 108, 109, 107, 101, 90]
  const half = (side: number, front: boolean) => (
    <g key={side} transform={`translate(180 0) scale(${side} 1)`}>
      {widths.map((w, i) => {
        const top = 29 + i * 15
        const end = 46 + i * 18
        const x = i < 6 ? 8 : 7 + (i - 5) * 10
        return front ? (
          <g key={i}>
            <path
              fill={paper}
              d={`M${w} ${top + 18}
             C${w + 5} ${top + 58},${x + 26} ${end - 5},${x + 1} ${end + 16}
             l-5 -6 C${x + 25} ${end - 12},${w - 2} ${top + 37},${w - 5} ${top + 15}Z`}
            />
            <path
              strokeWidth="1"
              d={`M${w} ${top + 21} C${w} ${top + 56},${x + 26} ${end - 7},${x + 1} ${end + 14}`}
            />
          </g>
        ) : (
          <path
            key={i}
            fill={t.shadow}
            d={`M8 ${top}
            C${w * 0.64} ${top - 5},${w + 1} ${top - 12},${w} ${top + 19}
            l-5 -3 C${w - 7} ${top - 9},${w * 0.5} ${top + 7},8 ${top + 9}Z`}
          />
        )
      })}
    </g>
  )
  return (
    <>
      {series(18, (i) => (
        <g key={i} transform={`translate(180 ${13 + i * 13})`}>
          <path d="M-7-4l-8 4 3 7 12 2 12-2 3-7-8-4Z" fill={t.hatch} />
          <path d="M-8-2Q0 0 8-2L7 7H-7Z" fill={paper} />
        </g>
      ))}
      {[-1, 1].map((s) => half(s, false))}
      <g data-beat="" fill={red}>
        <path
          strokeWidth="8"
          stroke={red}
          d="M201 109C181 80 224 75 221 98M205 99L208 76M217 96L228 81M195 112L184 89"
        />
        <path d="M200 105C198 88 218 91 226 103C251 100 256 130 240 161C222 163 177 140 181 119Q181 104 200 105Z" />
        <path
          stroke={paper}
          d="M239 153Q209 139 222 108M221 118Q201 104 193 119M221 135L205 130M220 128L235 119"
        />
      </g>
      {[-1, 1].map((s) => half(s, true))}
      <path d="M167 46q13 6 26 0l-6 33 2 60-9 19-9-19 2-60Z" fill={t.fine} />
      <path
        d="M173 59C123 28 113 54 76 29Q73 19 86 20C120 43 140 16 177 48ZM187 59C237 28 247 54 284 29Q287 19 274 20C240 43 220 16 183 48Z"
        fill={paper}
      />
      <path d="M170 51C125 24 115 50 82 25M190 51C235 24 245 50 278 25" />
    </>
  )
}

function storagesentry(t: Screens) {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g transform={`translate(180 ${181 - i * 48})`} key={i} data-lift={i === 2 ? '' : undefined}>
          <path d="M-123 0v12a123 52 0 0 0 246 0V0Z" fill={ink} />
          <ellipse rx="123" ry="52" fill={t.fine} />
          {series(11, (j) => (
            <ellipse key={j} rx={35 + j * 8} ry={14.8 + j * 3.38} strokeWidth=".85" />
          ))}
          <path d="M0 0L-103 28A123 52 0 0 0 4 52Z" fill={paper} opacity=".94" />
          <path d="M0 0L-48-48A123 52 0 0 1 76-41Z" fill={i === 2 ? red : paper} />
          <ellipse rx="29" ry="13" fill={paper} />
          <ellipse rx="20" ry="8" fill={ink} />
        </g>
      ))}
      <path fill={t.hatch} d="M240 100l72 84v27l-22 11-9-11-3-21Z" />
      <path fill={paper} d="M308 184L242 96l-7 3 43 91q17 22 30-6Z" />
      <circle cx="293" cy="186" r="7" fill={red} />
    </>
  )
}

function shorted(t: Screens) {
  return (
    <>
      <path d="M24 158l119 66 199-99M143 224v15" strokeDasharray="2 5" />
      {[40, 65, 31, 88, 67, 104, 118, 87, 133].map((h, i) => {
        const x = 50 + i * 32
        const y = 200 - i * 4
        return (
          <g key={i} transform={`translate(${x} ${y})`} data-lift={i === 8 ? '' : undefined}>
            <path d={`M-17-9v-${h}l17-9 17 9v${h}L0 0Z`} fill={i === 8 ? red : t.fine} />
            <path d={`M0 0v-${h}l17-9v${h}Z`} fill={ink} />
            <path d={`M-17 -${h + 9}l17-9 17 9-17 9Z`} fill={i === 8 ? red : paper} />
          </g>
        )
      })}
      <path d="M25 96l46-31 41 15 67-52 57 15 29-24m-19 1 19-1-3 18" stroke={red} strokeWidth="4" />
    </>
  )
}

function flaggr(t: Screens) {
  return (
    <g transform="rotate(-8 180 130)">
      <path fill={t.fine} d="M32 218l47-19 48 19-48 20Z" />
      <path d="M75 22h9v195h-9Z" fill={ink} />
      <circle cx="79" cy="19" r="7" fill={red} />
      {series(6, (row) => (
        <g key={row} transform={`translate(0 ${row * 19})`}>
          {series(10, (col) => {
            const x = 84 + col * 22
            const y = (i: number) => +(40 + 16 * Math.sin(i * 0.63 + 2.5)).toFixed(2)
            const slope = (i: number) => +(3.36 * Math.cos(i * 0.63 + 2.5)).toFixed(2)
            return (
              <path
                key={col}
                strokeWidth=".9"
                d={`M${x} ${y(col)} c7.33 ${slope(col)} 14.67 ${y(col + 1) - y(col) - slope(col + 1)} 22 ${y(col + 1) - y(col)}v19c-7.33 ${-slope(col + 1)} -14.67 ${y(col) - y(col + 1) + slope(col)} -22 ${y(col) - y(col + 1)}Z`}
                fill={(row + col) % 2 ? (col === 9 ? red : ink) : col > 3 && col < 7 ? t.fine : paper}
              />
            )
          })}
        </g>
      ))}
    </g>
  )
}

function telesis(t: Screens) {
  return (
    <>
      <circle cx="180" cy="130" r="110" fill={t.fine} />
      {series(4, (i) => (
        <circle key={i} cx="180" cy="130" r={26 + i * 24} strokeWidth="1" />
      ))}
      <path d="M180 10v242M60 130h240" strokeDasharray="3 4" />
      {series(60, (i) => (
        <path key={i} d={i % 5 === 0 ? 'M180 20v11' : 'M180 20v5'} transform={`rotate(${i * 6} 180 130)`} />
      ))}
      <path d="M24 130h78l19-34 22 70 28-101 26 126 18-61h121" stroke={paper} strokeWidth="14" />
      <path d="M24 130h78l19-34 22 70 28-101 26 126 18-61h121" strokeWidth="5" />
      <circle data-beat="" cx="215" cy="130" r="10" fill={red} />
    </>
  )
}

function brandbrain() {
  return (
    <>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(180 128) scale(${side} 1)`}>
          {series(26, (i) => (
            <path
              key={i}
              transform={`scale(${1 - i * 0.035}) rotate(${-i * 2.3} 52 2) translate(${i * 3} 0)`}
              strokeWidth={1.6 + i * 0.05}
              d="M6-78Q19-121 63-96 Q99-94 101-67 Q132-47 122-21 Q144 8 120 31 Q121 66 90 72 Q68 105 45 89 Q10 112 6 71 Q-3 37 15 10 Q-3-13 6-78Z"
            />
          ))}
          <path d="M67-40L98-61 144-33" strokeDasharray="4 4" />
          <circle cx="98" cy="-61" r="9" fill={side === 1 ? red : paper} strokeWidth="2" />
          <circle cx="144" cy="-33" r="4" fill={ink} />
        </g>
      ))}
      <path d="M116 46L156 104 202 163 246 195" stroke={red} strokeWidth="3" />
      <circle cx="156" cy="104" r="9" fill={red} />
      <circle cx="202" cy="163" r="9" fill={red} />
    </>
  )
}

function nutry(t: Screens) {
  return (
    <>
      <path
        fill={t.shadow}
        d="M169 78C76 32 41 146 103 215Q126 246 176 227Q236 254 265 198C321 98 258 35 169 78Z"
      />
      <path fill={paper} d="M169 78C107 39 68 136 127 215Q144 239 176 227Q235 242 261 181C298 90 236 48 169 78Z" />
      {series(9, (i) => (
        <path
          key={i}
          strokeWidth=".9"
          transform={`translate(180 150) scale(${1 - i * 0.034}) translate(-180 -150)`}
          d="M170 87C101 40 79 150 135 210Q150 225 177 217Q235 234 257 169C278 91 233 59 170 87Z"
        />
      ))}
      <path
        fill={paper}
        d="M169 63Q166 109 157 122Q140 136 160 162Q176 174 177 224Q186 180 200 162Q222 136 191 120Q177 105 180 70Z"
        stroke="none"
      />
      <path d="M170 77Q190 101 179 140T183 217M179 153Q158 162 160 178M181 142Q191 131 202 134" />
      <path
        fill={ink}
        d="M167 152q-24-20-9-24 11 0 9 24M191 144q-2 25 9 20 9-5-9-20M166 81Q170 40 136 18L145 12Q178 30 174 81Z"
      />
      <g data-lift="">
        <path d="M173 65Q185 1 273 16Q244 71 173 65Z" fill={red} />
        <path d="M174 63Q213 33 259 22" />
        {series(7, (i) => (
          <path key={i} d={`M${184 + i * 10} ${57 - i * 5}l9 -${20 - i}`} strokeWidth="1" />
        ))}
      </g>
    </>
  )
}

function website(t: Screens) {
  const sheet = (y: number, fill: string) => (
    <path transform={`translate(0 ${y})`} d="M24 103L196 17l141 72-172 86Z" fill={fill} />
  )
  return (
    <>
      {sheet(64, t.shadow)}
      {sheet(56, paper)}
      {sheet(46, t.fine)}
      {sheet(38, paper)}
      {sheet(30, t.hatch)}
      {sheet(22, paper)}
      <g data-lift="">
        {sheet(0, paper)}
        <g transform="matrix(1 .5 -1 .5 196 17)">
          <path d="M0 24h141M17 44h100v17H17Z" />
          <path d="M17 49h67v7H17Z" fill={ink} />
          {series(3, (i) => (
            <circle key={i} cx={14 + i * 10} cy="12" r="2.8" fill={i ? ink : red} />
          ))}
          {series(8, (i) => (
            <path key={i} d={`M17 ${77 + i * 9}h${i === 7 ? 40 : 56}`} strokeWidth="2.5" />
          ))}
          <path d="M86 76h38v65H86Z" fill={t.fine} />
          <circle cx="105" cy="99" r="13" fill={red} />
        </g>
      </g>
    </>
  )
}

const prints: Record<string, (t: Screens) => ReactNode> = {
  micropod,
  paprika,
  cuttlefish,
  loom,
  schol,
  storagesentry,
  shorted,
  flaggr,
  telesis,
  brandbrain,
  nutry,
  'this-site': website,
}

export function ProjectPrint({ slug, className, large = false }: { slug: string; className?: string; large?: boolean }) {
  const id = useId()
  const screen = (name: string) => `url(#${id}-${name})`
  const draw = prints[slug]
  if (!draw) return null
  const { box, screen: scale } = (large && LARGE[slug]) || { box: '0 0 360 260', screen: undefined }
  const finer = scale ? `scale(${scale})` : undefined
  return (
    <svg
      className={className}
      data-project-print={slug}
      aria-hidden="true"
      focusable="false"
      viewBox={box}
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      stroke={ink}
      fill="none"
    >
      <defs>
        {['fine', 'shadow'].map((name, i) => (
          <pattern
            key={name}
            id={id + '-' + name}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform={finer}
            stroke="none"
          >
            <rect width="5" height="5" fill={paper} />
            <circle cx="1.25" cy="1.25" r={i ? 1.25 : 0.65} fill={ink} />
            <circle cx="3.75" cy="3.75" r={i ? 1.25 : 0.65} fill={ink} />
          </pattern>
        ))}
        <pattern
          id={id + '-hatch'}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform={['rotate(32)', finer].filter(Boolean).join(' ')}
        >
          <rect width="4" height="4" stroke="none" fill={paper} />
          <path d="M1 0v4" strokeWidth="1.4" />
        </pattern>
      </defs>
      {draw({ fine: screen('fine'), shadow: screen('shadow'), hatch: screen('hatch'), large })}
    </svg>
  )
}
