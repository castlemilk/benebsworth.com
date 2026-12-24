import { expect, test } from '@playwright/test'

type Step = { kind: 'preset' | 'stop'; button: string; expectReadouts: string[]; expectPlateTitle?: string }
type Study = { slug: string; defaultReadouts: string[]; defaultPlateTitle: string; steps: Step[] }

// Each study opens paused on its decisive frame. The strings are numbers its model computes and
// its unit tests assert; they are checked against the lesson when this list is regenerated.
const STUDIES: Study[] = [
  {
    slug: "intermediate-axis",
    defaultReadouts: [
      "3.00 : 8.00 : 11.00",
      "unstable: tilt grows ×69.1 per turn (λ/Ω = 0.674)",
      "one every 2.53 turns, from K(k) = 5.359",
      "90.0° after 1.27 turns"
    ],
    defaultPlateTitle: "After 1.27 turns the spun axis is 90.0° from L. About the intermediate axis the handle flips every 2.53 turns",
    steps: [
      {
        kind: "preset",
        button: "Same spin on the long axis",
        expectReadouts: [
          "stable: one wobble every 1.48 turns",
          "none: axis stays 0.93° to 1.00° from L"
        ]
      },
      {
        kind: "preset",
        button: "Released 100× straighter",
        expectReadouts: [
          "one every 4.70 turns, from K(k) = 9.964",
          "90.0° after 2.35 turns"
        ]
      },
      {
        kind: "stop",
        button: "Inverted",
        expectReadouts: [
          "180.0° after 4.70 turns"
        ],
        expectPlateTitle: "After 4.70 turns the spun axis is 180.0° from L."
      }
    ]
  },
  {
    slug: "ewald-sphere",
    defaultReadouts: [
      "2 · 111 and 11−1 · 2θ 43.32° · d 2.087 Å",
      "27 of 112 by 71.87°",
      "68 of 112 excited · lit 12.5% of the turn"
    ],
    defaultPlateTitle: "At rotation 71.87°, 2 reflections lie on the Ewald sphere (111 and 11−1, lowest at 2θ 43.32°) and 27 of 112 have been recorded this turn.",
    steps: [
      {
        kind: "preset",
        button: "Iron, Cu Kα",
        expectReadouts: [
          "0 · nearest 121 misses by 0.0079 Å⁻¹",
          "22 of 86 by 71.87°",
          "52 of 86 excited · lit 8.4% of the turn"
        ]
      },
      {
        kind: "stop",
        button: "Full turn",
        expectReadouts: [
          "52 of 86 by 360.00°"
        ],
        expectPlateTitle: "52 of 86 have been recorded this turn"
      },
      {
        kind: "preset",
        button: "Copper, 200 kV electrons",
        expectReadouts: [
          "2.51 × 10⁷ reflections, d ≥ 0.0125 Å",
          "1,356 of 1,362 within 3 Å⁻¹ excited · lit 100.0% of the turn"
        ]
      },
      {
        kind: "stop",
        button: "Beam along [100]",
        expectReadouts: [
          "20 · lowest 020 · 2θ 0.80° · d 1.807 Å",
          "20 of 1,362 within 3 Å⁻¹ by 0.00°"
        ],
        expectPlateTitle: "At rotation 0.00°, 20 reflections lie on the Ewald sphere"
      }
    ]
  },
  {
    slug: "morse-torus",
    defaultReadouts: [
      "578 − 1680 + 1102 = 0",
      "(1, 1, 0) cylinder · 2 loops round the tube",
      "−1.266, −0.466, +0.466, +1.266 R"
    ],
    defaultPlateTitle: "At tilt 60° and water level 0.00 R the flooded part is a cylinder with Betti numbers (1, 1, 0) and Euler characteristic 0, bounded by 2 shoreline loops.",
    steps: [
      {
        kind: "preset",
        button: "Upright",
        expectReadouts: [
          "600 − 1752 + 1152 = 0",
          "−1.400, −0.600, +0.600, +1.400 R"
        ]
      },
      {
        kind: "stop",
        button: "One hole left to close",
        expectReadouts: [
          "+1.000 R",
          "1043 − 3090 + 2046 = −1",
          "(1, 2, 0) torus minus a disc · 1 loop bounding a disc"
        ],
        expectPlateTitle: "At tilt 90° and water level +1.00 R the flooded part is a torus minus a disc with Betti numbers (1, 2, 0) and Euler characteristic −1"
      },
      {
        kind: "preset",
        button: "Almost flat (2°)",
        expectReadouts: [
          "1093 − 3230 + 2136 = −1",
          "−0.435, −0.365, +0.365, +0.435 R"
        ]
      }
    ]
  },
  {
    slug: "backbone-helix",
    defaultReadouts: [
      "3.62, right-handed",
      "1.56 Å · 5.64 Å",
      "2.28 Å · 99.4°",
      "3.09 Å, O(i)···H–N(i+4), bonded"
    ],
    defaultPlateTitle: "At φ = −57°, ψ = −47° the chain winds a right-handed helix with 3.62 residues per turn, rising 1.56 Å per residue (pitch 5.64 Å).",
    steps: [
      {
        kind: "stop",
        button: "Extended strand",
        expectReadouts: [
          "2.00, flat twofold ribbon",
          "3.64 Å · 7.29 Å",
          "0.54 Å · 180.0°",
          "5.16 Å, O(i)···H–N(i+2), too far to bond"
        ],
        expectPlateTitle: "At φ = −180°, ψ = 180° the chain is a flat twofold ribbon: 2.00 residues per turn, rising 3.64 Å per residue."
      },
      {
        kind: "stop",
        button: "Halfway",
        expectReadouts: [
          "2.55, right-handed",
          "2.88 Å · 7.36 Å",
          "1.32 Å · 141.0°",
          "3.86 Å, O(i)···H–N(i+2), too far to bond"
        ],
        expectPlateTitle: "At φ = −119°, ψ = 67° the chain winds a right-handed helix with 2.55 residues per turn, rising 2.88 Å per residue (pitch 7.36 Å)."
      },
      {
        kind: "stop",
        button: "Target fold",
        expectReadouts: [
          "3.62, right-handed",
          "1.56 Å · 5.64 Å",
          "2.28 Å · 99.4°",
          "3.09 Å, O(i)···H–N(i+4), bonded"
        ],
        expectPlateTitle: "At φ = −57°, ψ = −47° the chain winds a right-handed helix with 3.62 residues per turn, rising 1.56 Å per residue (pitch 5.64 Å)."
      },
      {
        kind: "preset",
        button: "3₁₀ helix",
        expectReadouts: [
          "2.99, right-handed",
          "1.99 Å · 5.95 Å",
          "1.87 Å · 120.5°",
          "2.83 Å, O(i)···H–N(i+3), bonded"
        ]
      },
      {
        kind: "preset",
        button: "π-helix, τ opened to 114.9°",
        expectReadouts: [
          "4.41, right-handed",
          "1.14 Å · 5.00 Å",
          "2.78 Å · 81.7°",
          "2.74 Å, O(i)···H–N(i+5), bonded"
        ]
      },
      {
        kind: "preset",
        button: "β-strand",
        expectReadouts: [
          "2.01, right-handed",
          "3.47 Å · 6.98 Å",
          "0.78 Å · 178.8°",
          "4.67 Å, O(i)···H–N(i+2), too far to bond"
        ]
      },
      {
        kind: "preset",
        button: "Polyproline II",
        expectReadouts: [
          "2.99, left-handed",
          "3.08 Å · 9.23 Å",
          "1.29 Å · 120.2°",
          "3.77 Å, O(i)···H–N(i+2), too far to bond"
        ]
      }
    ]
  },
  {
    slug: "radiation-belt",
    defaultReadouts: [
      "23.13° / 23.15° to 23.17°",
      "16.33° · ±1.1%",
      "17.1 ms / 1.04 s / 2.44 min"
    ],
    defaultPlateTitle: "At L = 2, a 45° equatorial pitch angle mirrors at 23.13° magnetic latitude, where B is 2.00 times its equatorial value",
    steps: [
      {
        kind: "preset",
        button: "Outer-belt electron",
        expectReadouts: [
          "33.15°",
          "5.34°",
          "217 µs / 361 ms / 19.4 min"
        ]
      },
      {
        kind: "preset",
        button: "Inside the loss cone",
        expectReadouts: [
          "49.87° (below the surface) / none",
          "16.33°",
          "17.1 ms / no bounce / no drift"
        ]
      },
      {
        kind: "preset",
        button: "Inner-belt proton",
        expectReadouts: [
          "23.13° / 23.15° to 23.17°",
          "17.1 ms / 1.04 s / 2.44 min"
        ]
      },
      {
        kind: "stop",
        button: "Four bounces",
        expectReadouts: [
          "1.1° S · 55.1° west",
          "23.13° / 23.15° to 23.17°"
        ],
        expectPlateTitle: "The guiding centre is now at 1.1° S"
      }
    ]
  },
  {
    slug: "space-vector",
    defaultReadouts: [
      "Sector 1 · 0.825 / 0.000 / 0.175",
      "0.9125 / 0.0875 / 0.0875",
      "0.9763 · inside the cube (limit M = 1.155)",
      "0.953 V_dc · 86.4% of six-step"
    ],
    defaultPlateTitle: "At 0° with M = 1.100 and min-max injection, sector 1: T1 = 0.825, T2 = 0.000, T0 = 0.175. Leg duties 0.9125, 0.0875, 0.0875.",
    steps: [
      {
        kind: "preset",
        button: "Sine PWM overdriven (M = 1.1)",
        expectReadouts: [
          "1.0500 / 0.2250 / 0.2250",
          "1.0500 · outside the cube (limit M = 1.000)",
          "0.922 V_dc of 0.953 asked · clipped"
        ]
      },
      {
        kind: "preset",
        button: "Space vector at its limit (M = 1.155)",
        expectReadouts: [
          "1.0000 · inside the cube (limit M = 1.155)",
          "1.000 V_dc · 90.7% of six-step"
        ]
      },
      {
        kind: "stop",
        button: "Mid-sector (30°)",
        expectReadouts: [
          "Sector 1 · 0.500 / 0.500 / 0.000",
          "1.0000 / 0.5000 / 0.0000"
        ],
        expectPlateTitle: "At 30° with M = 1.155 and min-max injection, sector 1: T1 = 0.500, T2 = 0.500, T0 = 0.000. Leg duties 1.0000, 0.5000, 0.0000."
      }
    ]
  },
  {
    slug: "hopf-fibration",
    defaultReadouts: [
      "+1.0000 (128 points each)",
      "once, 0.586 from its centre",
      "1.414 and 1.000"
    ],
    defaultPlateTitle: "are 180.0° apart on the base sphere. The Gauss linking integral is +1.0000 at 128 points per fibre, linking number +1.",
    steps: [
      {
        kind: "preset",
        button: "Near the pole",
        expectReadouts: [
          "1.035 and 0.268",
          "once, 0.146 from its centre"
        ]
      },
      {
        kind: "stop",
        button: "B is the axis",
        expectReadouts: [
          "unbounded (a line)",
          "+1.0000 (128 points each)"
        ],
        expectPlateTitle: "fibre B over latitude −90°"
      },
      {
        kind: "preset",
        button: "Two nested tori",
        expectReadouts: [
          "1.103 and 0.466"
        ]
      }
    ]
  },
  {
    slug: "belt-trick",
    defaultReadouts: [
      "0.707 turns",
      "180.0° about (0.00, 1.00, 0.00)",
      "0 (even) · grazing at 180°",
      "0.0° · +1.000"
    ],
    defaultPlateTitle: "0 times (even) and its lift closes at +1 on a circle of radius 0.707",
    steps: [
      {
        kind: "preset",
        button: "One turn: stuck",
        expectReadouts: [
          "0.354 turns",
          "180.0° · 0.000",
          "0 · open path"
        ]
      },
      {
        kind: "stop",
        button: "Fully twisted",
        expectReadouts: [
          "1.000 turns",
          "1 (odd)",
          "0.0° · −1.000"
        ],
        expectPlateTitle: "1 time (odd), its lift ends at w = −1.000"
      },
      {
        kind: "preset",
        button: "Quarter-belt rung",
        expectReadouts: [
          "2.000 turns",
          "180.0° about (0.00, 0.00, 1.00)",
          "2 (even)"
        ]
      }
    ]
  },
  {
    slug: "jahn-teller",
    defaultReadouts: [
      "π · state turned 180.0° · 1 cone inside",
      "0.000 at θ = 180.0° · energy −1.000 E_JT",
      "trough −1.000 E_JT at 1.000 ρ₀, all the way round"
    ],
    defaultPlateTitle: "At loop angle 180°, the lower-sheet energy is −1.000 E_JT and the eigenvector overlap with its start is 0.000. The closed loop encloses 1 intersection and its geometric phase is π.",
    steps: [
      {
        kind: "stop",
        button: "Back at the start",
        expectReadouts: [
          "π · state turned 180.0° · 1 cone inside",
          "−1.000 at θ = 360.0° · energy −1.000 E_JT"
        ],
        expectPlateTitle: "At loop angle 360°, the lower-sheet energy is −1.000 E_JT and the eigenvector overlap with its start is −1.000. The closed loop encloses 1 intersection and its geometric phase is π."
      },
      {
        kind: "preset",
        button: "Warped trough, three wells",
        expectReadouts: [
          "wells −1.250 E_JT at 1.250 ρ₀ · saddles −0.833 E_JT at 0.833 ρ₀",
          "0.417 E_JT · cones at 10.00 ρ₀",
          "−1.000 at θ = 360.0° · energy −1.200 E_JT"
        ]
      },
      {
        kind: "preset",
        button: "Wide loop around four cones",
        expectReadouts: [
          "0 · state turned −360.0° · 4 cones inside",
          "1.875 E_JT · cones at 3.33 ρ₀"
        ]
      },
      {
        kind: "stop",
        button: "Half way",
        expectReadouts: [
          "−1.000 at θ = 180.0° · energy 12.876 E_JT"
        ],
        expectPlateTitle: "At loop angle 180°, the lower-sheet energy is 12.876 E_JT and the eigenvector overlap with its start is −1.000. The closed loop encloses 4 intersections and its geometric phase is 0."
      }
    ]
  },
  {
    slug: "supercoiling",
    defaultReadouts: [
      "Wr −4.526 · ΔTw −1.474",
      "−6.000 · edges link −6.000",
      "26.35 E₀",
      "n = 5.12, Wr/ΔLk = 0.75"
    ],
    defaultPlateTitle: "writhe −4.526 and excess twist −1.474",
    steps: [
      {
        kind: "preset",
        button: "Below the buckling threshold",
        expectReadouts: [
          "Wr 0.000 · ΔTw −1.000",
          "flat ring, n = 0; ring buckles above |ΔLk| = 1.155"
        ]
      },
      {
        kind: "preset",
        button: "Fat loop, aspect ≤ 4",
        expectReadouts: [
          "Wr −1.432 · ΔTw −4.568",
          "n = 2.43, Wr/ΔLk = 0.24"
        ]
      },
      {
        kind: "stop",
        button: "Flat ring, all twist",
        expectReadouts: [
          "Wr 0.000 · ΔTw −6.000",
          "73.00 E₀ = 201.8 kT"
        ],
        expectPlateTitle: "writhe 0.000 and excess twist −6.000"
      }
    ]
  },
  {
    slug: "dandelin-spheres",
    defaultReadouts: [
      "ellipse, e = 0.5774",
      "PF₁ + PF₂ = 1.7321 (PF₁ 1.0591, PF₂ 0.6730)",
      "0.5774 (PF₁ 1.0591, PD₁ 1.8344)"
    ],
    defaultPlateTitle: "the section is an ellipse of eccentricity 0.5774",
    steps: [
      {
        kind: "preset",
        button: "Hyperbola (β = 10°, α = 35°)",
        expectReadouts: [
          "hyperbola, e = 1.2022",
          "|PF₁ − PF₂| = 1.8867 (PF₁ 3.4124, PF₂ 1.5257)"
        ],
        expectPlateTitle: "a hyperbola of eccentricity 1.2022"
      },
      {
        kind: "stop",
        button: "Near vertex",
        expectReadouts: [
          "|PF₁ − PF₂| = 1.8867 (PF₁ 0.1908, PF₂ 2.0775)",
          "1.2022 (PF₁ 0.1908, PD₁ 0.1587)"
        ]
      }
    ]
  },
  {
    slug: "delaunay-paraboloid-lift",
    defaultReadouts: [
      "+0.2036 · outside the circle",
      "−0.0926 with A = 0.2275, R = 0.5436",
      "14.62° against 29.12° for Delaunay"
    ],
    defaultPlateTitle: "this set has 380 triangulations",
    steps: [
      {
        kind: "preset",
        button: "Probe inside the circle",
        expectReadouts: [
          "−0.2304 · inside the circle",
          "+0.1048 with A = 0.2275"
        ],
        expectPlateTitle: "The query point is inside the watched circle with height −0.2304"
      },
      {
        kind: "stop",
        button: "Lower hull",
        expectReadouts: [
          "−0.0667 · inside the circle",
          "0.6212 · flip 6 of 6, 100% folded"
        ],
        expectPlateTitle: "Flip 6 of 6 is 100% folded"
      }
    ]
  },
  {
    slug: "stokes-surface-independence",
    defaultReadouts: [
      "3.1416 | 3.1416 ωa² (closed pair 0.0000)",
      "0.368 | 1.000 ω",
      "0.7745 | 1.5708 ωa² (24.7% | 50.0% of Γ)"
    ],
    defaultPlateTitle: "Inside the ring at θ = 45° the surface patch holds 0.7745 ωa² (24.7% of Γ)",
    steps: [
      {
        kind: "preset",
        button: "Tilted loop, bowl below",
        expectReadouts: [
          "2.8934 ωa² (three integrals agree to ≤1e−12)",
          "2.3285 | 1.4032 ωa² (80.5% | 48.5% of Γ)"
        ],
        expectPlateTitle: "loop tilt 30°, the circulation is Γ = 2.8934 ωa²"
      },
      {
        kind: "stop",
        button: "Near the rim (θ = 72°)",
        expectReadouts: [
          "3.2529 | 2.6020 ωa² (112.4% | 89.9% of Γ)",
          "1.762 | 0.866 ω"
        ],
        expectPlateTitle: "the surface patch holds 3.2529 ωa² (112.4% of Γ)"
      }
    ]
  },
  {
    slug: "bessel-drum-modes",
    defaultReadouts: [
      "j₁₁ = 3.8317, 1 nodal diameter",
      "1.5933, 393.5 cents below 2",
      "drum 1.593 (phase 213.6°), string 2.000 (phase 0.0°)"
    ],
    defaultPlateTitle: "Mode (1, 1) of an ideal drumhead has 1 nodal diameter and 0 inner nodal circles",
    steps: [
      {
        kind: "preset",
        button: "(0, 2) one inner circle",
        expectReadouts: [
          "f₀₂/f₀₁ = 2.2954, 238.5 cents above 2",
          "drum 2.295 (phase 106.4°)"
        ],
        expectPlateTitle: "Mode (0, 2) of an ideal drumhead has 0 nodal diameters and 1 inner nodal circle"
      },
      {
        kind: "stop",
        button: "After 3 periods",
        expectReadouts: [
          "t = 3.00 T₀₁: drum 6.886 (phase 319.1°)",
          "string 6.000 (phase 0.0°)"
        ],
        expectPlateTitle: "After 3.00 fundamental periods it has completed 6.886 cycles"
      }
    ]
  },
  {
    slug: "relativistic-aberration",
    defaultReadouts: [
      "25.84° half-angle, 5.00% of the sky, 72 of 144 stars",
      "4.359 ahead, 0.229 astern",
      "γ = 2.294"
    ],
    defaultPlateTitle: "cone of half-angle 25.84°, 5.00% of the sky",
    steps: [
      {
        kind: "preset",
        button: "Star from astern (β = 0.99)",
        expectReadouts: [
          "8.11° half-angle, 0.50% of the sky",
          "150° → 29.64°"
        ],
        expectPlateTitle: "cone of half-angle 8.11°, 0.50% of the sky"
      },
      {
        kind: "stop",
        button: "Half the rapidity",
        expectReadouts: [
          "β = 0.868, γ = 2.011",
          "29.82° half-angle, 6.62% of the sky"
        ],
        expectPlateTitle: "cone of half-angle 29.82°, 6.62% of the sky"
      }
    ]
  },
  {
    slug: "arago-spot",
    defaultReadouts: [
      "2.000 (first zone radius √(λb) = 0.707 mm)",
      "1.000 behind the disc, 0.000 behind the matching hole",
      "dark ring at 189 µm (0.383 λb/a gives 191 µm)"
    ],
    defaultPlateTitle: "the Fresnel number is N = 2.000: the on-axis intensity is 1.000 I₀ behind the disc",
    steps: [
      {
        kind: "preset",
        button: "Hole at N = 1 (four times brighter)",
        expectReadouts: [
          "4.000 behind the hole, 1.000 behind the matching disc",
          "dark ring at 573 µm, 0.710 I₀"
        ],
        expectPlateTitle: "With a hole of radius 1.00 mm, a screen 1.58 m behind it"
      },
      {
        kind: "stop",
        button: "1.5 radii out",
        expectReadouts: [
          "r = 1.50 mm (1.50 a), I/I₀ = 0.035, in geometric shadow"
        ]
      }
    ]
  },
  {
    slug: "skin-effect-conductor",
    defaultReadouts: [
      "δ = 9.35 mm · a/δ = 3.21",
      "R_ac/R_dc = 1.877 · R_ac = 11.45 µΩ/m",
      "axis −0.199 · mean +0.313"
    ],
    defaultPlateTitle: "AC resistance 1.877 times the DC value",
    steps: [
      {
        kind: "preset",
        button: "Same wire at 1 MHz",
        expectReadouts: [
          "R_ac/R_dc = 6.991 · R_ac = 48.43 mΩ/m",
          "lags 748.8°"
        ]
      },
      {
        kind: "stop",
        button: "Surface current zero (ωt = 90°)",
        expectReadouts: [
          "ωt = 90° · surface +0.000",
          "mean +0.071"
        ]
      }
    ]
  },
  {
    slug: "symmetrical-components",
    defaultReadouts: [
      "|I_a| = 6.00 pu, all returning through earth",
      "1.20 × three-phase",
      "a +2.00 +2.00 +2.00 = +6.00"
    ],
    defaultPlateTitle: "The fault current is 6.00 pu against 5.00 pu",
    steps: [
      {
        kind: "preset",
        button: "Line-to-ground on a line (healthy phases 1.249 pu)",
        expectReadouts: [
          "|I_a| = 3.00 pu, all returning through earth",
          "b 1.249 · c 1.249 pu"
        ],
        expectPlateTitle: "phase magnitudes of 0.000, 1.249 and 1.249 pu"
      },
      {
        kind: "stop",
        button: "One full cycle (ωt = 360°, 20 ms)",
        expectReadouts: [
          "ωt = 360° · a +0.800 −0.200 −0.600 = 0.000",
          "b −0.400 +0.100 −0.600 = −0.900"
        ],
        expectPlateTitle: "Drawn at ωt = 360°"
      }
    ]
  },
  {
    slug: "hertzian-dipole-detachment",
    defaultReadouts: [
      "ωt = 66.6° · kr = 0.853 (r = 0.136 λ) · |Ψ| = 0.812",
      "|E_θ/H_φ| = 266.4 Ω",
      "R_r = 789.0 (dl/λ)² Ω"
    ],
    defaultPlateTitle: "Hertzian dipole at ωt = 66.6° with p/p₀ = +0.397",
    steps: [
      {
        kind: "preset",
        button: "Deep near field (kr = 0.3)",
        expectReadouts: [
          "kr = 0.30 (r = 0.048 λ) · 11.1 : 3.33 : 1",
          "|E_θ/H_φ| = 1152.5 Ω"
        ],
        expectPlateTitle: "At the observation radius kr = 0.30 (r = 0.048 λ)"
      },
      {
        kind: "stop",
        button: "Last line lets go (ωt = 90°)",
        expectReadouts: [
          "ωt = 90.0° · none, next forms at 225.8° at kr = 1.414",
          "reactive/radiated = 37.0"
        ],
        expectPlateTitle: "Hertzian dipole at ωt = 90.0°"
      }
    ]
  },
  {
    slug: "cyclohexane-pucker-sphere",
    defaultReadouts: [
      "θ = 50.8° · φ = 90° · Q = 0.625 Å",
      "half-chair, C2 down and C3 up · 45.2 kJ/mol",
      "amber 16.6°, teal 58.7°"
    ],
    defaultPlateTitle: "the ring is the half-chair, C2 down and C3 up",
    steps: [
      {
        kind: "preset",
        button: "Twist-boat at Q = 0.838 Å",
        expectReadouts: [
          "twist-boat, axis through C1 and C4 · 23.0 kJ/mol",
          "amber 39.7°, teal 39.7°"
        ],
        expectPlateTitle: "the ring is the twist-boat, axis through C1 and C4"
      },
      {
        kind: "stop",
        button: "Halfway down",
        expectReadouts: [
          "θ = 45° · φ = 90° · Q = 0.838 Å",
          "5.8° of arc from the half-chair"
        ]
      }
    ]
  },
  {
    slug: "madelung-sum",
    defaultReadouts: [
      "1.7518 · Evjen cube 2 of 2, half-width 2 r₀",
      "M = 1.747565 · error +0.0042 (+0.24%)",
      "124 neighbours: 26 whole, 54 half, 36 quarter, 8 eighth"
    ],
    defaultPlateTitle: "cubes, Evjen fractions, cube 2 of 2: partial sum 1.7518",
    steps: [
      {
        kind: "preset",
        button: "Whole-ion spheres to 3 r₀",
        expectReadouts: [
          "5.8260 · shell 8 of 8 at 3.000 r₀",
          "Q = −13 e · 122 whole neighbours · Q/R = −4.3333"
        ],
        expectPlateTitle: "spheres, whole ions, shell 8 of 8 at 3.000 r₀: partial sum 5.8260"
      },
      {
        kind: "stop",
        button: "Halfway",
        expectReadouts: [
          "−0.8665 · shell 4 of 8 at 2.000 r₀",
          "426.9 kJ/mol from this sum"
        ],
        expectPlateTitle: "shell 4 of 8 at 2.000 r₀: partial sum −0.8665"
      }
    ]
  },
  {
    slug: "cochlear-tonotopy",
    defaultReadouts: [
      "place 25.85 mm from the base (x = 0.2614 from the apex)",
      "4.06 mm basal of tone 1",
      "3.77 mm per octave · 80.9 Hz per mm"
    ],
    defaultPlateTitle: "A4 at 440.0 Hz has its place 25.85 mm from the base",
    steps: [
      {
        kind: "preset",
        button: "Lowest piano octave, unrolled (A0 to A1)",
        expectReadouts: [
          "place 34.67 mm from the base (x = 0.0094 from the apex)",
          "1.07 mm basal of tone 1"
        ],
        expectPlateTitle: "A0 at 27.5 Hz has its place 34.67 mm from the base"
      },
      {
        kind: "stop",
        button: "Half period",
        expectReadouts: [
          "Passive wave of tone 1 at 0.50 of a period",
          "crest 0.04 mm short of the place · 0.45 mm wide at half height"
        ]
      }
    ]
  },
  {
    slug: "murray-branching",
    defaultReadouts: [
      "0.794 and 0.794 r₀ · Σr³ = 1.000 r₀³ · area ×1.260",
      "37.47° + 37.47° = 74.93°",
      "+0.00 % (radii +0.00 %, junction +0.00 %)"
    ],
    defaultPlateTitle: "74.9° apart, where 74.9° is cheapest",
    steps: [
      {
        kind: "preset",
        button: "Area-preserving daughters (n = 2)",
        expectReadouts: [
          "shear ×1.414 and ×1.414",
          "41.41° + 41.41° = 82.82°"
        ]
      },
      {
        kind: "stop",
        button: "Fronts at t = 1.00 r₀/U₀",
        expectReadouts: [
          "dye at t = 1.00 r₀/U₀",
          "+3.11 % (radii +3.11 %, junction +0.00 %)"
        ]
      }
    ]
  },
  {
    slug: "euler-pole-plates",
    defaultReadouts: [
      "45.7 mm/yr at δ = 33.3° (arm 3498 km)",
      "36.0°N 120.6°W · S35.8°E",
      "20.0 Myr · 14.97° · 914 km"
    ],
    defaultPlateTitle: "North America relative to Pacific, NUVEL-1A pole 48.7°N 78.2°W at 0.7486°/Myr",
    steps: [
      {
        kind: "preset",
        button: "East Pacific Rise (148.0 mm/yr)",
        expectReadouts: [
          "148.0 mm/yr at δ = 78.2° (arm 6236 km)",
          "20.0 Myr · 27.20° · 2960 km"
        ],
        expectPlateTitle: "Nazca relative to Pacific, NUVEL-1A pole 55.6°N 90.1°W at 1.3599°/Myr"
      },
      {
        kind: "stop",
        button: "30 Myr on",
        expectReadouts: [
          "30.0 Myr · 40.80° · 4441 km",
          "55.6°N 90.1°W · 1.3599°/Myr"
        ]
      }
    ]
  },
  {
    slug: "sun-synchronous-j2",
    defaultReadouts: [
      "+0.9853°/day vs +0.9856°/day",
      "98.603°",
      "13:30 on day 46 · −0.5 min/yr"
    ],
    defaultPlateTitle: "the node moves +0.9853°/day against the mean Sun",
    steps: [
      {
        kind: "preset",
        button: "Space station (51.6°)",
        expectReadouts: [
          "−4.9510°/day vs +0.9856°/day",
          "19:26 on day 46 · −23.75 min/day"
        ]
      },
      {
        kind: "stop",
        button: "Day 91",
        expectReadouts: [
          "01:22 on day 91 · −23.75 min/day",
          "97.103°"
        ]
      }
    ]
  },
  {
    slug: "relu-folding-regions",
    defaultReadouts: [
      "176 = 16 copies × 11",
      "79 (12 units)",
      "16 at x₂ = −0.38 (one layer ≤ 13)"
    ],
    defaultPlateTitle: "176 linear regions in the window from 176 activation cells",
    steps: [
      {
        kind: "preset",
        button: "Seeded 3 × 4 (40 regions)",
        expectReadouts: [
          "40 from 40 activation cells",
          "9 at x₂ = −0.38 (one layer ≤ 13)"
        ],
        expectPlateTitle: "(seeded draw): 40 linear regions in the window"
      },
      {
        kind: "stop",
        button: "Near edge x₂ = −0.96",
        expectReadouts: [
          "7 at x₂ = −0.96 (one layer ≤ 13)",
          "40 from 40 activation cells"
        ],
        expectPlateTitle: "Along the cut x₂ = −0.96 the output has 7 affine pieces"
      }
    ]
  },
  {
    slug: "momentum-ravine",
    defaultReadouts: [
      "0.9802/step · distance 0.549",
      "691 vs 86 (rate alone: 69)",
      "3.306 of 3.339"
    ],
    defaultPlateTitle: "condition number κ = 100, after 30 iterations",
    steps: [
      {
        kind: "preset",
        button: "Too much momentum (β = 0.95)",
        expectReadouts: [
          "0.9749/step · distance 0.323",
          "691 vs 537 (rate alone: 544)"
        ],
        expectPlateTitle: "spectral radius 0.9749"
      },
      {
        kind: "stop",
        button: "Transient peak (k = 4)",
        expectReadouts: [
          "0.9749/step · distance 0.710 · loss 0.903 (k = 4)",
          "0.9802/step · distance 0.923 · loss 0.852 (k = 4)"
        ],
        expectPlateTitle: "after 4 iterations"
      }
    ]
  },
  {
    slug: "high-dimensional-sphere",
    defaultReadouts: [
      "|x| ≤ 0.1646 = 1.646/√d",
      "129 of 150 (exact share 90%)",
      "10.0% ≤ 51.6%"
    ],
    defaultPlateTitle: "Unit sphere in d = 100 dimensions. The band |x| ≤ 0.1646 (1.646/√d) about any equator holds 90% of the area",
    steps: [
      {
        kind: "preset",
        button: "Archimedes (d = 3)",
        expectReadouts: [
          "|x| ≤ 0.9000 = 1.559/√d",
          "140 of 150"
        ]
      },
      {
        kind: "stop",
        button: "Equator of x₂",
        expectReadouts: [
          "135 of 150",
          "|x| ≤ 0.9000"
        ]
      }
    ]
  },
  {
    slug: "cosmic-horizons-light-cone",
    defaultReadouts: [
      "13.80 Gyr · 14.51 Gly",
      "47.01 Gly · 16.68 Gly",
      "5.85 Gly at z = 1.59 · z = 1.48"
    ],
    defaultPlateTitle: "past light cone reaches its widest radius, 5.85 Gly, at z = 1.59",
    steps: [
      {
        kind: "preset",
        button: "Einstein-de Sitter: no event horizon",
        expectReadouts: [
          "29.01 Gly · none (Λ = 0)",
          "4.30 Gly at z = 1.25 · z = 3.00"
        ],
        expectPlateTitle: "particle horizon 29.01 Gly and no event horizon"
      },
      {
        kind: "stop",
        button: "Today",
        expectReadouts: [
          "9.67 Gyr · 14.51 Gly",
          "0.00 Gly · 14.51 Gly · light approaches at 1.00 c"
        ]
      }
    ]
  },
  {
    slug: "schwarzschild-isco",
    defaultReadouts: [
      "3.450 M · 0.9445",
      "none: the barrier is gone",
      "plunge · horizon after 1.51 turns, τ = 99.4 M",
      "r = 3.75 M after 1.21 turns"
    ],
    defaultPlateTitle: "Schwarzschild radial potential for L = 3.450 M",
    steps: [
      {
        kind: "preset",
        button: "Zoom-whirl",
        expectReadouts: [
          "4.56 M unstable · 8.76 M stable",
          "bound 4.64 to 16.20 M · advance 833.6°"
        ]
      },
      {
        kind: "stop",
        button: "Quarter (25%)",
        expectReadouts: [
          "Particle at τ = 176.6 M",
          "r = 4.64 M after 1.66 turns"
        ]
      }
    ]
  },
  {
    slug: "projectile-envelope",
    defaultReadouts: [
      "53.62 m in 3.27 s (+1.18 m vs 45°)",
      "θ* = 37.20°, R_max = 53.72 m",
      "52.44 m (short by 1.28 m)"
    ],
    defaultPlateTitle: "Launched at 35° from height 15 m at 20 m/s with no air drag, the projectile travels 53.6",
    steps: [
      {
        kind: "preset",
        button: "Flat ground (h = 0 m, 45°)",
        expectReadouts: [
          "40.77 m in 2.88 s (matches 45°)",
          "θ* = 45.00°, R_max = 40.77 m"
        ],
        expectPlateTitle: "Launched at 45° from height 0 m at 20 m/s with no air drag"
      },
      {
        kind: "stop",
        button: "Launch",
        expectReadouts: [
          "40.77 m in 2.88 s (matches 45°)",
          "θ* = 45.00°, R_max = 40.77 m"
        ]
      }
    ]
  },
  {
    slug: "snell-rainbow-caustic",
    defaultReadouts: [
      "i = 59.32°, r = 40.24° (n = 1.3314)",
      "φ = 42.31° (primary caustic 42.31° at b/R = 0.8617)",
      "1.74° bow (red outside) · 8.16° dark band (42.31° to 50.47°)"
    ],
    defaultPlateTitle: "At impact parameter b/R = 0.86 and wavelength 656 nm (n = 1.3314)",
    steps: [
      {
        kind: "preset",
        button: "Primary violet caustic (405 nm)",
        expectReadouts: [
          "i = 59.32°, r = 39.80° (n = 1.3435)",
          "φ = 40.57° (primary caustic 40.58° at b/R = 0.8554)"
        ],
        expectPlateTitle: "At impact parameter b/R = 0.86 and wavelength 405 nm (n = 1.3435)"
      },
      {
        kind: "stop",
        button: "Entry refraction",
        expectReadouts: [
          "i = 59.32°, r = 39.80° (n = 1.3435)",
          "φ = 40.57° (primary caustic 40.58° at b/R = 0.8554)"
        ]
      }
    ]
  },
  {
    slug: "archimedes-hat-box",
    defaultReadouts: [
      "A = 2.1991 (17.50% of 4πR² = 12.5664)",
      "Δz = 0.3500 (φ: 20.0° to 43.8°, Δs = 0.4152)",
      "r̄/R = 0.8429, Δs/Δz = 1.1863 (exact product 1.0000)"
    ],
    defaultPlateTitle: "On a sphere of radius 1.00, the belt from latitude 20.0° to 43.8° has vertical height Δz",
    steps: [
      {
        kind: "preset",
        button: "Near the pole (slant ×3)",
        expectReadouts: [
          "A = 0.4398 (3.50% of 4πR² = 12.5664)",
          "Δz = 0.0700 (φ: 65.0° to 77.5°, Δs = 0.2182)"
        ],
        expectPlateTitle: "On a sphere of radius 1.00, the belt from latitude 65.0° to 77.5°"
      },
      {
        kind: "stop",
        button: "On the sphere",
        expectReadouts: [
          "A = 0.4398 (3.50% of 4πR² = 12.5664)",
          "Δz = 0.0700 (φ: 65.0° to 77.5°, Δs = 0.2182)"
        ]
      }
    ]
  },
  {
    slug: "titration-buffer-surface",
    defaultReadouts: [
      "Vb = 25.00 mL, pH = 8.73 (slope 80.96 pH/mL)",
      "ΔpH = 2.54 (7.46 → 10.00, pH_eq 8.73)",
      "now 24.70 µM (half-eq 38.42 mM, eq 24.70 µM)"
    ],
    defaultPlateTitle: "Titrating 25.00 mL of 0.10 M monoprotic acid (pKₐ 4.76) with 0.10 M NaOH. At Vb = 25.00",
    steps: [
      {
        kind: "preset",
        button: "Strong acid (HCl-like, pKa 1.0)",
        expectReadouts: [
          "Vb = 25.00 mL, pH = 7.09 (slope 3546.00 pH/mL)",
          "ΔpH = 5.82 (4.18 → 10.00, pH_eq 7.09)"
        ],
        expectPlateTitle: "Titrating 25.00 mL of 0.10 M monoprotic acid (pKₐ 1.00) with 0.10 M NaOH"
      },
      {
        kind: "stop",
        button: "Start (0 mL)",
        expectReadouts: [
          "Vb = 0.00 mL, pH = 1.21 (slope 0.03 pH/mL)",
          "ΔpH = 5.82 (4.18 → 10.00, pH_eq 7.09)"
        ]
      }
    ]
  },
  {
    slug: "hardy-weinberg-simplex",
    defaultReadouts: [
      "p = 0.7878, q = 0.2122 (F = 0.00)",
      "D 0.6207, H 0.3343, R 0.0450",
      "w̄ = 0.8709 · q* = 0.1579, w̄* = 0.8737 (balancing)"
    ],
    defaultPlateTitle: "With s₂ = 0.80, s₁ = 0.15, initial p₀ = 0.30 and F₀ = −0.25",
    steps: [
      {
        kind: "preset",
        button: "Neutral Hardy–Weinberg (s1=s2=0)",
        expectReadouts: [
          "p = 0.3000, q = 0.7000 (F = 0.00)",
          "D 0.0900, H 0.4200, R 0.4900"
        ],
        expectPlateTitle: "With s₂ = 0.00, s₁ = 0.00, initial p₀ = 0.30 and F₀ = 0.00"
      },
      {
        kind: "stop",
        button: "Gen 0 (off-HW start)",
        expectReadouts: [
          "p = 0.3000, q = 0.7000 (F = 0.00)",
          "D 0.0900, H 0.4200, R 0.4900"
        ]
      }
    ]
  },
  {
    slug: "wheatstone-bridge-sensitivity",
    defaultReadouts: [
      "V_out = 0.2379 V (open-circuit V_th = 0.2381 V)",
      "V_s = 10.00 V · V_A 5.2381 V, V_B 5.0000 V",
      "−4.76% (linear V_lin = 0.2500 V)"
    ],
    defaultPlateTitle: "In quarter-bridge mode with δ = 10%, live supply 10.00 V",
    steps: [
      {
        kind: "preset",
        button: "Balanced null (supply drift test)",
        expectReadouts: [
          "V_out = 0.0000 V (open-circuit V_th = 0.0000 V)",
          "V_s = 12.00 V · V_A 6.0000 V, V_B 6.0000 V"
        ],
        expectPlateTitle: "In quarter-bridge mode with δ = 0%, live supply 12.00 V"
      },
      {
        kind: "stop",
        button: "Supply +14% rise",
        expectReadouts: [
          "V_out = 0.0000 V (open-circuit V_th = 0.0000 V)",
          "V_s = 13.70 V · V_A 6.8485 V, V_B 6.8485 V"
        ]
      }
    ]
  },
  {
    slug: "kepler-equal-areas",
    defaultReadouts: [
      "2.5133 AU²/yr (5% wedge ΔA = 0.1257 AU²)",
      "v₀ = 7.8540 AU/yr, centre (0, 4.7124)",
      "7.8540 AU/yr (speed 6.6467 AU/yr, 31.5 km/s)"
    ],
    defaultPlateTitle: "Orbit with eccentricity 0.60, semi-major axis 1.00 AU and inclination 18°",
    steps: [
      {
        kind: "preset",
        button: "Halley-like comet (e = 0.85)",
        expectReadouts: [
          "2.0269 AU²/yr (5% wedge ΔA = 0.1862 AU²)",
          "v₀ = 9.7387 AU/yr, centre (0, 8.2779)"
        ],
        expectPlateTitle: "Orbit with eccentricity 0.85, semi-major axis 1.50 AU and inclination 18"
      },
      {
        kind: "stop",
        button: "Perihelion (fastest)",
        expectReadouts: [
          "2.0269 AU²/yr (5% wedge ΔA = 0.1862 AU²)",
          "v₀ = 9.7387 AU/yr, centre (0, 8.2779)"
        ]
      }
    ]
  },
  {
    slug: "euler-buckling-pitchfork",
    defaultReadouts: [
      "9.8696 N (pinned–pinned (K = 1.0)), applied P = 12.3370 N",
      "a_eq = 0.4502 (live 0.4416, double well (barrier ΔU = 0.0127))",
      "U″(a_eq) = 0.5000 (straight state −0.2500)"
    ],
    defaultPlateTitle: "Column with pinned–pinned (K = 1.0) ends has critical load P_cr = 9.8696 N",
    steps: [
      {
        kind: "preset",
        button: "Subcritical stable (λ = 0.70)",
        expectReadouts: [
          "9.8696 N (pinned–pinned (K = 1.0)), applied P = 6.9087 N",
          "a_eq = 0.0000 (live 0.0001, subcritical single well)"
        ],
        expectPlateTitle: "Column with pinned–pinned (K = 1.0) ends has critical load P_cr = 9.8696"
      },
      {
        kind: "stop",
        button: "Initial nudge",
        expectReadouts: [
          "9.8696 N (pinned–pinned (K = 1.0)), applied P = 6.9087 N",
          "a_eq = 0.0000 (live 0.3600, subcritical single well)"
        ]
      }
    ]
  },
  {
    slug: "pca-variance-ellipsoid",
    defaultReadouts: [
      "1.8500, 0.1500, 0.0625 (tr 2.0625)",
      "96.97% (2.0000 of 2.0625; optimal 96.97%)",
      "0.0625 (3.03% lost; raw x₃-drop 0.3818)"
    ],
    defaultPlateTitle: "With correlation 0.85, thickness σ₃ = 0.25 and plane tilt 0°",
    steps: [
      {
        kind: "preset",
        button: "Tilted 40° (lost variance)",
        expectReadouts: [
          "1.8500, 0.1500, 0.0625 (tr 2.0625)",
          "61.16% (1.2614 of 2.0625; optimal 96.97%)"
        ],
        expectPlateTitle: "With correlation 0.85, thickness σ₃ = 0.25 and plane tilt 40°"
      },
      {
        kind: "stop",
        button: "Full 3D cloud",
        expectReadouts: [
          "1.8500, 0.1500, 0.0625 (tr 2.0625)",
          "61.16% (1.2614 of 2.0625; optimal 96.97%)"
        ]
      }
    ]
  },
  {
    slug: "laplace-harmonic-membrane",
    defaultReadouts: [
      "1.0000 (mean on r₀ = 0.50 is 1.0000)",
      "6.25% at r₀ = 0.50 (amplitude 0.0500 of 0.80)",
      "probe max 1.3000 < rim max 2.3000"
    ],
    defaultPlateTitle: "On the unit disc with harmonic mode n = 4, ripple amplitude aₙ = 0.80",
    steps: [
      {
        kind: "preset",
        button: "High-frequency ripple (n = 8)",
        expectReadouts: [
          "1.0000 (mean on r₀ = 0.50 is 1.0000)",
          "0.39% at r₀ = 0.50 (amplitude 0.0031 of 0.80)"
        ],
        expectPlateTitle: "On the unit disc with harmonic mode n = 8, ripple amplitude aₙ = 0.80"
      },
      {
        kind: "stop",
        button: "Near centre (r₀ = 0.10)",
        expectReadouts: [
          "1.0000 (mean on r₀ = 0.10 is 1.0000)",
          "0.00% at r₀ = 0.10 (amplitude 0.0000 of 0.80)"
        ]
      }
    ]
  }
]

const literal = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

for (const width of [390, 1440]) for (const study of STUDIES) {
  test(`${study.slug} reproduces its worked numbers at ${width}px`, async ({ browser, baseURL }) => {
    const phone = width === 390
    const context = await browser.newContext({
      baseURL, viewport: { width, height: 900 }, hasTouch: phone, reducedMotion: 'reduce', colorScheme: phone ? 'dark' : 'light',
    })
    try {
      const page = await context.newPage()
      const errors: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      if (phone) await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type.includes('webgl') ? null : original.apply(this, [type, ...args] as Parameters<typeof original>)
        } as typeof original
      })
      const bench = page.locator('[data-workbench]')
      const readouts = bench.locator('[data-readouts]')
      await page.goto(`/lab/${study.slug}/`)
      await expect(bench.locator(phone ? '[data-renderer="svg"]' : 'canvas')).toBeVisible({ timeout: 15_000 })
      for (const text of study.defaultReadouts) await expect(readouts).toContainText(text)
      await expect(bench.getByRole('img', { name: literal(study.defaultPlateTitle) })).toBeVisible()
      for (const step of study.steps) {
        const group = step.kind === 'preset' ? bench.locator('[aria-label="Experiment presets"]') : bench.getByRole('group', { name: 'Inspect a frame' })
        const button = group.getByRole('button', { name: step.button, exact: true })
        if (phone) await button.tap()
        else { await button.focus(); await button.press('Enter') }
        for (const text of step.expectReadouts) await expect(readouts).toContainText(text)
        if (step.expectPlateTitle) await expect(bench.getByRole('img', { name: literal(step.expectPlateTitle) })).toBeVisible()
      }
      await bench.getByRole('button', { name: 'Reset experiment' }).click()
      for (const text of study.defaultReadouts) await expect(readouts).toContainText(text)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(errors).toEqual([])
    } finally { await context.close() }
  })
}
