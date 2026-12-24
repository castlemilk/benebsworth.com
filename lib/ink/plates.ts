/** Articles whose picture is one of our own raster heroes get ink plates (scripts/gen-ink.mts). */
export const hasPlate = ({ heroImage }: { heroImage: string }) => heroImage.startsWith('/blog/') && !heroImage.endsWith('.svg')
