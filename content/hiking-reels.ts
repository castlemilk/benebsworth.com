export type HikeReelItem = {
  type: 'image' | 'video'
  src: string
  srcSet?: string
  poster?: string
  width: number
  height: number
  alt: string
  caption: string
  position?: string
}

export type HikeReel = {
  items: HikeReelItem[]
}

const image = (
  name: string,
  width: number,
  height: number,
  alt: string,
  caption: string,
  position = '50% 50%',
): HikeReelItem => ({
  type: 'image',
  src: `/hiking/reels/${name}-1536.webp`,
  srcSet: `/hiking/reels/${name}-768.webp 768w, /hiking/reels/${name}-1536.webp 1536w`,
  width,
  height,
  alt,
  caption,
  position,
})

const video = (
  name: string,
  width: number,
  height: number,
  alt: string,
  caption: string,
  position = '50% 50%',
): HikeReelItem => ({
  type: 'video',
  src: `/hiking/reels/${name}.mp4`,
  poster: `/hiking/reels/${name}-poster-1536.webp`,
  width,
  height,
  alt,
  caption,
  position,
})

export const hikeReels: Record<string, HikeReel> = {
  'larapinta-trail': {
    items: [
      image('larapinta-red-ridge-dawn', 4032, 3024, 'Red desert ridgeline at dawn on the Larapinta Trail', 'Red ridgeline at first light', '50% 52%'),
      video('larapinta-sunrise-range-loop', 1920, 1440, 'Sunrise moving across the West MacDonnell Ranges', 'Sunrise over the ranges', '50% 56%'),
      image('larapinta-gorge-water', 4032, 3024, 'Still water beneath red rock in a Larapinta gorge', 'Still water below red rock', '50% 54%'),
      image('larapinta-trail-morning', 4032, 3024, 'A hiker crossing open ground on the Larapinta Trail', 'Open ground in the morning', '50% 50%'),
      image('larapinta-red-gorge', 4032, 3024, 'Red rock walls and green trees in a Larapinta gorge', 'Red walls, green shade', '50% 50%'),
      image('larapinta-still-water', 4032, 3024, 'A wide still waterhole beside red rock on the Larapinta Trail', 'A waterhole in the gorge', '50% 56%'),
      image('larapinta-range-cairn', 4032, 3024, 'A stone cairn above the West MacDonnell Ranges', 'A cairn above the ranges', '50% 52%'),
      image('larapinta-red-wall', 4032, 3024, 'A high red rock wall rising above trees on the Larapinta Trail', 'The red wall rises', '50% 50%'),
      image('larapinta-gorge-stone', 3024, 4032, 'Stone, water and red rock inside a narrow Larapinta gorge', 'Stone and water in the gorge', '50% 50%'),
      image('larapinta-evening-reflection', 4032, 3024, 'Rock reflected in a still Larapinta waterhole', 'Evening reflection', '50% 55%'),
    ],
  },
  'dolomites-alta-via-1': {
    items: [
      image('alta-via-scree-amphitheatre', 4032, 3024, 'Walkers crossing a pale scree amphitheatre beneath Dolomite walls', 'Across the pale scree amphitheatre', '50% 54%'),
      image('alta-via-braies-morning', 4032, 3024, 'Morning light on limestone cliffs reflected in Lago di Braies', 'First light over Lago di Braies', '50% 52%'),
      image('alta-via-braies-boat', 4032, 3024, 'A person rowing a wooden boat across Lago di Braies beneath limestone cliffs', 'Rowing out on Lago di Braies', '50% 54%'),
      image('alta-via-last-light', 4032, 3024, 'Evening light across pale limestone walls and the valley below', 'Last light on the pale walls', '50% 52%'),
      image('alta-via-alpine-valley', 3024, 4032, 'A grassy alpine valley beneath Dolomite peaks and a small moon', 'A high valley under a small moon', '50% 52%'),
      image('alta-via-limestone-tower', 3024, 4032, 'A limestone tower rising above a green valley in the Dolomites', 'A tower above the valley', '50% 48%'),
      video('alta-via-limestone-loop', 1920, 1440, 'A held moment beneath pale limestone walls in the Dolomites', 'Among the limestone walls', '50% 50%'),
      image('alta-via-high-lake-cloud', 3024, 4032, 'A small alpine lake beneath cloud-covered mountains', 'Cloud settling over the high lake', '50% 46%'),
      image('alta-via-high-point-celebration', 4032, 3024, 'A hiker with raised arms on a rocky high point above the Dolomites', 'Arms open on the high point', '50% 50%'),
    ],
  },
}

export function hikeReelFor(slug: string) {
  return hikeReels[slug]
}
