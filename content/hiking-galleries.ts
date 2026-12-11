import type { Asset } from '@/lib/gen/content'

/**
 * Locally published gallery selections for hikes whose photographs are not yet
 * managed through the remote manifest pipeline. These are derivatives of the
 * owner's Apple Photos library; use the curated public web files only, not the
 * original library paths or private exports.
 */
const asset = (
  name: string,
  width: number,
  height: number,
  alt: string,
  caption: string,
): Asset => ({
  id: name,
  url: `/hiking/reels/${name}-1536.webp`,
  thumb: `/hiking/reels/${name}-768.webp`,
  alt,
  caption,
  width,
  height,
  slot: '',
  lat: 0,
  lng: 0,
  takenAt: '',
})

export const localHikeGalleries: Record<string, Asset[]> = {
  'larapinta-trail': [
    asset('larapinta-red-ridge-dawn', 1536, 1152, 'Red desert ridgeline at dawn on the Larapinta Trail', 'Red ridgeline at first light'),
    asset('larapinta-gorge-water', 1536, 1152, 'Still water beneath red rock in a Larapinta gorge', 'Still water below red rock'),
    asset('larapinta-trail-morning', 1536, 1152, 'A hiker crossing open ground on the Larapinta Trail', 'Open ground in the morning'),
    asset('larapinta-red-gorge', 1536, 1152, 'Red rock walls and green trees in a Larapinta gorge', 'Red walls, green shade'),
    asset('larapinta-still-water', 1536, 1152, 'A wide still waterhole beside red rock on the Larapinta Trail', 'A waterhole in the gorge'),
    asset('larapinta-range-cairn', 1536, 1152, 'A stone cairn above the West MacDonnell Ranges', 'A cairn above the ranges'),
    asset('larapinta-red-wall', 1536, 1152, 'A high red rock wall rising above trees on the Larapinta Trail', 'The red wall rises'),
    asset('larapinta-gorge-stone', 1536, 2048, 'Stone, water and red rock inside a narrow Larapinta gorge', 'Stone and water in the gorge'),
    asset('larapinta-evening-reflection', 1536, 1152, 'Rock reflected in a still Larapinta waterhole', 'Evening reflection'),
  ],
  'dolomites-alta-via-1': [
    asset('alta-via-braies-morning', 1536, 1152, 'Morning light on limestone cliffs reflected in Lago di Braies', 'First light over Lago di Braies'),
    asset('alta-via-braies-boat', 1536, 1152, 'A person rowing a wooden boat across Lago di Braies beneath limestone cliffs', 'Rowing out on Lago di Braies'),
    asset('alta-via-scree-amphitheatre', 1536, 1152, 'Walkers crossing a pale scree amphitheatre beneath Dolomite walls', 'Across the pale scree amphitheatre'),
    asset('alta-via-last-light', 1536, 1152, 'Evening light across pale limestone walls and the valley below', 'Last light on the pale walls'),
    asset('alta-via-alpine-valley', 1536, 2048, 'A grassy alpine valley beneath Dolomite peaks and a small moon', 'A high valley under a small moon'),
    asset('alta-via-limestone-tower', 1536, 2048, 'A limestone tower rising above a green valley in the Dolomites', 'A tower above the valley'),
    asset('alta-via-small-lake-mist', 1536, 2048, 'A misty path beside a small mountain lake', 'Mist gathering beside the lake'),
    asset('alta-via-high-point-celebration', 1536, 1152, 'A hiker with raised arms on a rocky high point above the Dolomites', 'Arms open on the high point'),
    asset('alta-via-high-lake-cloud', 1536, 2048, 'A small alpine lake beneath cloud-covered mountains', 'Cloud settling over the high lake'),
    asset('alta-via-cloudfire-sunset', 1536, 2048, 'Sunlit cloud glowing beneath a Dolomite summit at sunset', 'Cloudfire at dusk'),
    asset('alta-via-valley-stone', 1536, 1152, 'Rocky outcrops and grass beneath heavy cloud in a mountain valley', 'Stone, grass and heavy cloud'),
    asset('alta-via-mist-outcrop', 1536, 2048, 'A hiker standing on a rocky outcrop as mist moves through the peaks', 'Standing into the mist'),
    asset('alta-via-cliff-valley', 1536, 2048, 'A limestone cliff rising above a steep green valley', 'Limestone above the valley'),
    asset('alta-via-descent-mist', 1536, 2048, 'A misty forested valley beneath cloud-covered mountains', 'Down through the misted trees'),
  ],
}

export function localHikeGallery(slug: string) {
  return localHikeGalleries[slug] ?? []
}
