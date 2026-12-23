export interface Tile {
  id: string
  name: string
  stockName: string
  good: number
  bad: number
  restore: number
  boxes: string[]
  photo: string | null
}

export interface Cell {
  tileId: string | null
  // Kept as a continuous angle so repeated clockwise turns never jump backwards.
  rotation: number
}

export interface ImageFeatures {
  hue: number
  saturation: number
  lightness: number
  edge: number
  symmetry: number
  profiles: number[][]
}
