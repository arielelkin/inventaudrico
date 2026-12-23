// Main visible motif in the inventory photos. Aged cream backgrounds often
// overwhelm the coloured pigment when hue is measured across the whole tile.
const families = {
  green: [32, 33, 38, 41, 42, 54, 59],
  neutral: [6, 12, 18, 19, 20, 43, 51, 58, 61, 64, 69, 81, 84, 88, 98],
  red: [3, 5, 9, 11, 13, 15, 17, 22, 28, 30, 31, 35, 44, 45, 52, 57, 63, 67, 79, 82, 86, 87, 94, 99],
  blue: [2, 4, 7, 16, 21, 23, 36, 39, 40, 49, 55, 62, 70, 74],
  purple: [1, 14, 34, 47, 53, 60, 66, 75, 83],
  yellow: [8, 10, 56, 73, 78, 96],
  orange: [37, 46, 50, 80, 92, 95, 97],
}

export type PaletteColor = keyof typeof families
export const motifColors = new Map<string, PaletteColor>()
for (const color of Object.keys(families) as PaletteColor[]) {
  for (const id of families[color]) motifColors.set('tile-' + String(id).padStart(3, '0'), color)
}
