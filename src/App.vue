<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { matchEdges } from './edges'
import { inventory, tileById, tileImage, totals } from './data/inventory'
import { motifColors, type PaletteColor } from './data/palette'
import { patterns, type Pattern, suggestMoves, analyseInventory, createSmartArrangement } from './smart'
import type { ColourDirection } from './smart'
import type { Cell, ImageFeatures, Tile } from './types'

type Locale = 'en' | 'fr' | 'es'
type ColorFilter = 'all' | PaletteColor

const messages = {
  en: {
    eclipse: 'Eclipse', tartan: 'Tartan', meander: 'Meander', atelier: 'Atelier', dunes: 'Dunes',
    windmill: 'Windmill', scallops: 'Scallops', hourglass: 'Hourglass', syncopation: 'Syncopation', portals: 'Portals',
    joinEdges: 'Continue the drawing',
    spiral: 'Spiral', arcade: 'Arcade', fault: 'Fault line', align: 'Match edges', undoAlign: 'Undo matching', noMatch: 'No closer match found', matched: '{count} rotations · {percent}% lower mismatch',
    automatic: 'Automatic',
    styleLabel: 'Style',
    previousStyle: 'Previous style', nextStyle: 'Next style',
    waves: 'Waves',
    weave: 'Basket weave',
    patchwork: 'Patchwork',
    gradient: 'Gradient',
    frames: 'Frames',
    diamonds: 'Diamonds',
    cross: 'Crossed diagonals',
    onBoard: 'On board',
    other: 'Other',
    limited: 'Stock limits the requested mix',
    zoom: 'Zoom', alternate: 'Continue the alternating pattern',
    brandEyebrow: 'Hydraulic tile inventory', brandTitle: 'Mosaic workshop', collectionTotals: 'Collection totals',
    good: 'Good', bad: 'Damaged', designs: 'Designs', composition: 'Composition', workspace: 'Workspace',
    rows: 'Rows', columns: 'Columns', random: 'Random', smart: 'Smart', analysing: 'Analysing', clear: 'Clear',
    footprint: 'footprint', tileSize: '20 × 20 cm tiles', placed: 'placed', cancelSelection: 'Cancel selection',
    master: 'Master', inventory: 'Inventory', searchPlaceholder: 'Search design or box…', filterInventory: 'Filter inventory',
    available: 'Available', all: 'All', unavailable: 'No good stock', selectedToPlace: 'Selected for placement',
    noBox: 'Box not specified', goodPlural: 'good', badPlural: 'damaged', noResults: 'No matching designs.',
    instruction: 'Drag a tile from the inventory, or select one and click a grid cell.',
    selected: '{name} selected. Click a cell to place it.', selectionCancelled: 'Placement selection cancelled.',
    noGoodLeft: 'There are no good {name} tiles left.', cleared: 'Mosaic cleared. All good stock is available again.',
    randomDone: 'Random composition generated within the good-stock limits.',
    analysingMessage: 'Analysing colour, contrast, geometry and symmetry…',
    centre: 'Start with a focal point',
    balance: 'Balance the opposite side',
    turn: 'Repeat a quarter turn away',
    echo: 'Echo the colour and texture',
    contrast: 'Add colour contrast',
    place: 'Place',
    another: 'Another idea',
    tap: 'Tap a tile to rotate or remove it',
    location: 'Row {r} · Col {c}',
    smartDone: 'Smart pattern created.',
    smartFailed: 'The image analysis could not be completed.', selectionCleared: 'Selection cleared.',
    occupiedCell: '{name}, row {row}, column {column}', emptyCell: 'Empty cell, row {row}, column {column}',
    rotate: 'Rotate 90°', remove: 'Remove', language: 'Language', gridFull: 'There is no empty space in the mosaic.',
    filterColor: 'Filter by dominant colour', colorAll: 'All colours', colorRed: 'Red', colorOrange: 'Orange',
    colorYellow: 'Yellow', colorGreen: 'Green', colorBlue: 'Blue', colorPurple: 'Purple', colorNeutral: 'Neutral',
    colourDirection: 'Colour direction', dominant: 'Dominant', secondary: 'Secondary', dominantShare: 'Dominant share',
    chooseDominant: 'Choose dominant colour', chooseSecondary: 'Choose secondary colour',
    applyColourDirection: 'Apply colour direction when generating',
    diversity: 'Diversity', diversityValue: '{value}% · {count} distinct designs',
    applyDiversity: 'Apply diversity when generating', showMetadata: 'Details', compositionTiles: 'In composition', noCompositionTiles: 'No tiles placed yet.',
    tileName: 'Tile', quantity: 'Count', boxes: 'Boxes',
  },
  fr: {
    eclipse: 'Éclipse', tartan: 'Tartan', meander: 'Méandre', atelier: 'Atelier', dunes: 'Dunes',
    windmill: 'Moulin', scallops: 'Écailles', hourglass: 'Sablier', syncopation: 'Syncope', portals: 'Portails',
    joinEdges: 'Prolongez le dessin',
    spiral: 'Spirale', arcade: 'Arcades', fault: 'Faille', align: 'Raccorder les bords', undoAlign: 'Annuler les raccords', noMatch: 'Aucun meilleur raccord', matched: '{count} rotations · écart réduit de {percent} %',
    automatic: 'Automatique',
    styleLabel: 'Style',
    previousStyle: 'Style précédent', nextStyle: 'Style suivant',
    waves: 'Vagues',
    weave: 'Tressage',
    patchwork: 'Patchwork',
    gradient: 'Dégradé',
    frames: 'Cadres',
    diamonds: 'Losanges',
    cross: 'Diagonales croisées',
    onBoard: 'En place',
    other: 'Autres',
    limited: 'Stock insuffisant pour ces proportions',
    zoom: 'Zoom', alternate: 'Poursuivez l’alternance',
    brandEyebrow: 'Inventaire de carreaux hydrauliques', brandTitle: 'Atelier de mosaïques', collectionTotals: 'Totaux de la collection',
    good: 'Bons', bad: 'Abîmés', designs: 'Motifs', composition: 'Composition', workspace: 'Espace de travail',
    rows: 'Lignes', columns: 'Colonnes', random: 'Aléatoire', smart: 'Intelligente', analysing: 'Analyse', clear: 'Vider',
    footprint: 'dimensions', tileSize: 'carreaux de 20 × 20 cm', placed: 'placés', cancelSelection: 'Annuler la sélection',
    master: 'Maître', inventory: 'Inventaire', searchPlaceholder: 'Rechercher un motif ou une caisse…', filterInventory: "Filtrer l’inventaire",
    available: 'Disponibles', all: 'Tous', unavailable: 'Aucun bon', selectedToPlace: 'Sélectionné pour placer',
    noBox: 'Caisse non indiquée', goodPlural: 'bons', badPlural: 'abîmés', noResults: 'Aucun motif correspondant.',
    instruction: "Faites glisser un carreau depuis l’inventaire, ou sélectionnez-le puis cliquez sur une case.",
    selected: '{name} sélectionné. Cliquez sur une case pour le placer.', selectionCancelled: 'Sélection de placement annulée.',
    noGoodLeft: 'Il ne reste aucun carreau {name} en bon état.', cleared: 'Mosaïque vidée. Tout le stock en bon état est à nouveau disponible.',
    randomDone: 'Composition aléatoire générée dans les limites du stock en bon état.',
    analysingMessage: 'Analyse de la couleur, du contraste, de la géométrie et de la symétrie…',
    centre: 'Créez un point focal',
    balance: 'Équilibrez le côté opposé',
    turn: 'Répétez à un quart de tour',
    echo: 'Reprenez la couleur et la texture',
    contrast: 'Ajoutez du contraste',
    place: 'Poser',
    another: 'Autre idée',
    tap: 'Touchez un carreau pour le tourner ou le retirer',
    location: 'Ligne {r} · Col {c}',
    smartDone: 'Motif intelligent créé.',
    smartFailed: "L’analyse des images n’a pas pu être terminée.", selectionCleared: 'Sélection annulée.',
    occupiedCell: '{name}, ligne {row}, colonne {column}', emptyCell: 'Case vide, ligne {row}, colonne {column}',
    rotate: 'Tourner de 90°', remove: 'Retirer', language: 'Langue', gridFull: "Il n’y a aucune case vide dans la mosaïque.",
    filterColor: 'Filtrer par couleur dominante', colorAll: 'Toutes les couleurs', colorRed: 'Rouge', colorOrange: 'Orange',
    colorYellow: 'Jaune', colorGreen: 'Vert', colorBlue: 'Bleu', colorPurple: 'Violet', colorNeutral: 'Neutre',
    colourDirection: 'Direction chromatique', dominant: 'Dominante', secondary: 'Secondaire', dominantShare: 'Part dominante',
    chooseDominant: 'Choisir la couleur dominante', chooseSecondary: 'Choisir la couleur secondaire',
    applyColourDirection: 'Appliquer la direction chromatique à la génération',
    diversity: 'Diversité', diversityValue: '{value} % · {count} motifs distincts',
    applyDiversity: 'Appliquer la diversité à la génération', showMetadata: 'Détails', compositionTiles: 'Dans la composition', noCompositionTiles: 'Aucun carreau placé.',
    tileName: 'Carreau', quantity: 'Qté', boxes: 'Caisses',
  },
  es: {
    eclipse: 'Eclipse', tartan: 'Tartán', meander: 'Meandro', atelier: 'Taller', dunes: 'Dunas',
    windmill: 'Molino', scallops: 'Escamas', hourglass: 'Reloj de arena', syncopation: 'Síncopa', portals: 'Portales',
    joinEdges: 'Continúa el dibujo',
    spiral: 'Espiral', arcade: 'Arcada', fault: 'Falla', align: 'Ajustar bordes', undoAlign: 'Deshacer ajuste', noMatch: 'No se encontró un ajuste mejor', matched: '{count} giros · diferencia reducida un {percent} %',
    automatic: 'Automática',
    styleLabel: 'Estilo',
    previousStyle: 'Estilo anterior', nextStyle: 'Estilo siguiente',
    waves: 'Ondas',
    weave: 'Trenzado',
    patchwork: 'Retales',
    gradient: 'Degradado',
    frames: 'Marcos',
    diamonds: 'Rombos',
    cross: 'Diagonales cruzadas',
    onBoard: 'En el tablero',
    other: 'Otros',
    limited: 'Stock insuficiente para esta proporción',
    zoom: 'Ampliar', alternate: 'Continúa la alternancia',
    brandEyebrow: 'Inventario hidráulico', brandTitle: 'Taller de mosaicos', collectionTotals: 'Totales de la colección',
    good: 'Buenos', bad: 'Malos', designs: 'Diseños', composition: 'Composición', workspace: 'Espacio de trabajo',
    rows: 'Filas', columns: 'Columnas', random: 'Aleatorio', smart: 'Inteligente', analysing: 'Analizando', clear: 'Vaciar',
    footprint: 'huella', tileSize: 'baldosas de 20 × 20 cm', placed: 'colocadas', cancelSelection: 'Cancelar selección',
    master: 'Maestro', inventory: 'Inventario', searchPlaceholder: 'Buscar diseño o caja…', filterInventory: 'Filtrar inventario',
    available: 'Disponibles', all: 'Todos', unavailable: 'Sin buenos', selectedToPlace: 'Seleccionado para colocar',
    noBox: 'Caja sin indicar', goodPlural: 'buenos', badPlural: 'malos', noResults: 'No hay diseños que coincidan.',
    instruction: 'Arrastra una pieza del inventario o selecciónala y haz clic en una celda.',
    selected: '{name} seleccionado. Haz clic en una celda para colocarlo.', selectionCancelled: 'Selección de colocación cancelada.',
    noGoodLeft: 'No quedan piezas buenas de {name}.', cleared: 'Mosaico vaciado. Todo el stock bueno vuelve a estar disponible.',
    randomDone: 'Composición aleatoria generada respetando el stock bueno.',
    analysingMessage: 'Analizando color, contraste, geometría y simetría…',
    centre: 'Crea un punto focal',
    balance: 'Equilibra el lado opuesto',
    turn: 'Repite a un cuarto de vuelta',
    echo: 'Repite el color y la textura',
    contrast: 'Añade contraste de color',
    place: 'Colocar',
    another: 'Otra idea',
    tap: 'Toca una baldosa para girarla o quitarla',
    location: 'Fila {r} · Col {c}',
    smartDone: 'Patrón inteligente creado.',
    smartFailed: 'No se pudo completar el análisis.', selectionCleared: 'Selección cancelada.',
    occupiedCell: '{name}, fila {row}, columna {column}', emptyCell: 'Hueco vacío, fila {row}, columna {column}',
    rotate: 'Girar 90°', remove: 'Quitar', language: 'Idioma', gridFull: 'No hay ningún hueco vacío en el mosaico.',
    filterColor: 'Filtrar por color dominante', colorAll: 'Todos los colores', colorRed: 'Rojo', colorOrange: 'Naranja',
    colorYellow: 'Amarillo', colorGreen: 'Verde', colorBlue: 'Azul', colorPurple: 'Morado', colorNeutral: 'Neutro',
    colourDirection: 'Dirección de color', dominant: 'Dominante', secondary: 'Secundario', dominantShare: 'Proporción dominante',
    chooseDominant: 'Elegir color dominante', chooseSecondary: 'Elegir color secundario',
    applyColourDirection: 'Aplicar la dirección de color al generar',
    diversity: 'Diversidad', diversityValue: '{value}% · {count} diseños distintos',
    applyDiversity: 'Aplicar diversidad al generar', showMetadata: 'Detalles', compositionTiles: 'En la composición', noCompositionTiles: 'Aún no hay piezas colocadas.',
    tileName: 'Pieza', quantity: 'Cant.', boxes: 'Cajas',
  },
} as const

type MessageKey = keyof typeof messages.en

function detectLocale(): Locale {
  const savedLocale = localStorage.getItem('mosaic-language')
  if (savedLocale === 'en' || savedLocale === 'fr' || savedLocale === 'es') return savedLocale
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const candidate of candidates) {
    const code = candidate.toLowerCase().split('-')[0]
    if (code === 'en' || code === 'fr' || code === 'es') return code
  }
  return 'en'
}

const locale = ref<Locale>(detectLocale())
function t(key: MessageKey, values: Record<string, string | number> = {}) {
  return Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), messages[locale.value][key] as string)
}

const MIN_SIZE = 1
const MAX_SIZE = 24
const STORAGE_KEY = 'mosaic-workbench-v1'

function emptyCell(): Cell { return { tileId: null, rotation: 0 } }

type EdgePreview = { rotations: number[]; count: number; percent: number }

function initialState() {
  // Four rosettes inside a striped border with checkerboard corners.
  const fallback = { match: null, style: 'frames' as Pattern, rows: 6, columns: 6, cells: Array.from({ length: 36 }, (_, i) => {
    const x = i % 6, y = Math.floor(i / 6)
    const side = x === 0 || x === 5
    const end = y === 0 || y === 5
    if (side && end) return { tileId: 'tile-063', rotation: 0 }
    if (side || end) return { tileId: 'tile-018', rotation: side ? 90 : 0 }
    return { tileId: 'tile-005', rotation: y % 2 ? (x % 2 ? 0 : 90) : (x % 2 ? 270 : 180) }
  }) }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as { rows: number; columns: number; cells: Cell[]; style?: Pattern; match?: EdgePreview }
    const validSize = (value: number) => Number.isInteger(value) && value >= MIN_SIZE && value <= MAX_SIZE
    if (!validSize(saved.rows) || !validSize(saved.columns) || saved.cells.length !== saved.rows * saved.columns) return fallback
    const counts = new Map<string, number>()
    const cells = saved.cells.map((cell) => {
      const tile = cell.tileId ? tileById.get(cell.tileId) : null
      if (!tile) return emptyCell()
      const next = (counts.get(tile.id) ?? 0) + 1
      if (next > tile.good) return emptyCell()
      counts.set(tile.id, next)
      return { tileId: tile.id, rotation: Number.isFinite(cell.rotation) ? cell.rotation : 0 }
    })
    const style = saved.style && patterns.includes(saved.style) ? saved.style : fallback.style
    const previous = saved.match
    const match = previous && Array.isArray(previous.rotations) && previous.rotations.length === cells.length
      && previous.rotations.every(Number.isFinite) && Number.isFinite(previous.percent) && previous.count > 0
      ? previous : null
    return { rows: saved.rows, columns: saved.columns, cells, style, match }
  } catch { return fallback }
}

const saved = initialState()
const zoomed = ref(false)
const rows = ref(saved.rows)
const columns = ref(saved.columns)
const cells = ref<Cell[]>(saved.cells)
const edgePreview = ref<EdgePreview | null>(saved.match)
// Every edit ends the comparison. A match sets the new snapshot after applying its turns.
watch(cells, () => { edgePreview.value = null }, { deep: true, flush: 'sync' })
const search = ref('')
const stockFilter = ref<'available' | 'all' | 'unavailable'>('available')
const colorFilter = ref<ColorFilter>('all')
const dominantPaletteColor = ref<PaletteColor>('green')
const secondaryPaletteColor = ref<PaletteColor>('neutral')
const dominance = ref(60)
const applyColourDirection = ref(false)
const diversity = ref(25)
const applyDiversity = ref(false)
const showTileMetadata = ref(false)
const selectedTileId = ref<string | null>(inventory.find((tile) => tile.good > 0)?.id ?? null)
const brushTileId = ref<string | null>(null)
const selectedCell = ref<number | null>(null)
const dragSource = ref<{ type: 'inventory'; tileId: string } | { type: 'grid'; index: number } | null>(null)
const rotatingCells = ref(new Set<number>())
const rotationTimers = new Map<number, number>()
const isAnalysing = ref(false)
const analysisProgress = ref({ done: 0, total: 0 })
const features = shallowRef<Record<string, ImageFeatures>>({})
const styleRuns = new Map<Pattern, number>()
const smartStyle = ref<Pattern>(saved.style)
const notice = ref<{ key: MessageKey; values?: Record<string, string | number> }>({ key: 'instruction' })
const noticeText = computed(() => t(notice.value.key, notice.value.values))

function setNotice(key: MessageKey, values?: Record<string, string | number>) { notice.value = { key, values } }

let previousRows = rows.value
let previousColumns = columns.value

const usedCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const cell of cells.value) if (cell.tileId) counts.set(cell.tileId, (counts.get(cell.tileId) ?? 0) + 1)
  return counts
})
const placed = computed(() => cells.value.filter((cell) => cell.tileId).length)
const compositionTiles = computed(() => inventory.flatMap((tile) => {
  const count = usedCounts.value.get(tile.id) ?? 0
  return count ? [{ tile, count }] : []
}))
const numberFormatter = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 2 }))
const footprint = computed(() => `${numberFormatter.value.format(columns.value * 0.2)} × ${numberFormatter.value.format(rows.value * 0.2)} m`)
const area = computed(() => numberFormatter.value.format(rows.value * columns.value * 0.04))
const colorsReady = computed(() => Object.keys(features.value).length > 0)
const colorFilters: Array<{ value: ColorFilter; label: MessageKey; swatch: string }> = [
  { value: 'all', label: 'colorAll', swatch: 'conic-gradient(#b44d3b, #d4a84f, #58805e, #427488, #76547c, #b44d3b)' },
  { value: 'red', label: 'colorRed', swatch: '#a84b3f' },
  { value: 'orange', label: 'colorOrange', swatch: '#c97943' },
  { value: 'yellow', label: 'colorYellow', swatch: '#d0ad50' },
  { value: 'green', label: 'colorGreen', swatch: '#557962' },
  { value: 'blue', label: 'colorBlue', swatch: '#4f7384' },
  { value: 'purple', label: 'colorPurple', swatch: '#765c78' },
  { value: 'neutral', label: 'colorNeutral', swatch: '#a59b8c' },
]
const paletteSwatches = computed(() => colorFilters.filter((option): option is { value: PaletteColor; label: MessageKey; swatch: string } => option.value !== 'all'))
const colourDirection = computed<ColourDirection>(() => ({
  dominantTileIds: new Set(inventory.filter((tile) => tileColor(tile) === dominantPaletteColor.value).map((tile) => tile.id)),
  secondaryTileIds: new Set(inventory.filter((tile) => tileColor(tile) === secondaryPaletteColor.value).map((tile) => tile.id)),
  dominance: dominance.value,
}))
const mix = computed(() => {
  const { dominantTileIds, secondaryTileIds, dominance } = colourDirection.value
  const count = (ids: Set<string>) => inventory.reduce((sum, tile) =>
    sum + (ids.has(tile.id) ? usedCounts.value.get(tile.id) ?? 0 : 0), 0)
  const stock = (ids: Set<string>) => inventory.reduce((sum, tile) =>
    sum + (ids.has(tile.id) ? tile.good : 0), 0)
  const goal = Math.round(rows.value * columns.value * dominance / 100)
  const dominant = count(dominantTileIds)
  const secondary = count(secondaryTileIds)
  return { dominant, secondary, other: placed.value - dominant - secondary,
    limited: stock(dominantTileIds) < goal || stock(secondaryTileIds) < rows.value * columns.value - goal }
})
const diversityTarget = computed(() => Math.min(
  rows.value * columns.value,
  inventory.filter((tile) => tile.good > 0).length,
  Math.max(1, Math.round(rows.value * columns.value * diversity.value / 100)),
))

function selectPaletteColor(role: 'dominant' | 'secondary', color: PaletteColor) {
  if (role === 'dominant') {
    if (color === secondaryPaletteColor.value) secondaryPaletteColor.value = dominantPaletteColor.value
    dominantPaletteColor.value = color
  } else {
    if (color === dominantPaletteColor.value) dominantPaletteColor.value = secondaryPaletteColor.value
    secondaryPaletteColor.value = color
  }
}

function paletteLabel(color: PaletteColor) {
  return t(colorFilters.find((option) => option.value === color)?.label ?? 'colorNeutral')
}

function tileColor(tile: Tile): PaletteColor | null {
  const motif = motifColors.get(tile.id)
  if (motif) return motif
  const feature = features.value[tile.id]
  if (!feature) return null
  if (feature.saturation < 0.12 || feature.lightness < 0.16) return 'neutral'
  const hue = feature.hue
  if (hue < 20 || hue >= 340) return 'red'
  if (hue < 48) return 'orange'
  if (hue < 78) return 'yellow'
  if (hue < 168) return 'green'
  if (hue < 258) return 'blue'
  return 'purple'
}
const visibleColorFilters = computed(() => colorFilters.filter((option) =>
  option.value === 'all' || inventory.some((tile) => tileColor(tile) === option.value),
))

function remaining(tile: Tile) { return Math.max(0, tile.good - (usedCounts.value.get(tile.id) ?? 0)) }
const ideas = computed(() => placed.value === cells.value.length ? [] :
  suggestMoves(cells.value, columns.value, selectedCell.value, inventory.filter(tile => remaining(tile)), features.value))
const ideaIndex = ref(0)
watch(ideas, () => { ideaIndex.value = 0 })
const idea = computed(() => ideas.value[ideaIndex.value])
const activeCell = computed(() => selectedCell.value !== null && cells.value[selectedCell.value]?.tileId
  ? tileById.get(cells.value[selectedCell.value].tileId!) : null)

function acceptIdea() {
  const move = idea.value
  if (!move || cells.value[move.index].tileId || !remaining(move.tile)) return
  brushTileId.value = null
  placeTile(move.index, move.tile.id)
  cells.value[move.index].rotation = move.rotation
}

function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase() }

const filteredInventory = computed(() => {
  const query = normalize(search.value.trim())
  return inventory.filter((tile) => {
    const matchesSearch = !query || normalize(`${tile.name} ${tile.boxes.join(' ')}`).includes(query)
    const matchesStock = stockFilter.value === 'all' || (stockFilter.value === 'available' && tile.good > 0) || (stockFilter.value === 'unavailable' && tile.good === 0)
    const matchesColor = colorFilter.value === 'all' || tileColor(tile) === colorFilter.value
    return matchesSearch && matchesStock && matchesColor
  })
})

let featurePromise: Promise<Record<string, ImageFeatures>> | null = null
function ensureFeatures() {
  if (Object.keys(features.value).length > 0) return Promise.resolve(features.value)
  if (!featurePromise) {
    featurePromise = analyseInventory(inventory, (done, total) => { analysisProgress.value = { done, total } })
      .then((result) => { features.value = result; return result })
      .finally(() => { featurePromise = null })
  }
  return featurePromise
}

function resizeGrid(newRows: number, newColumns: number) {
  const resized = Array.from({ length: newRows * newColumns }, emptyCell)
  for (let row = 0; row < Math.min(previousRows, newRows); row += 1) {
    for (let column = 0; column < Math.min(previousColumns, newColumns); column += 1) {
      resized[row * newColumns + column] = cells.value[row * previousColumns + column] ?? emptyCell()
    }
  }
  cells.value = resized
  zoomed.value = false
  previousRows = newRows
  previousColumns = newColumns
  selectedCell.value = null
}

watch(locale, (value) => { localStorage.setItem('mosaic-language', value); document.documentElement.lang = value }, { immediate: true })
watch([rows, columns], ([newRows, newColumns]) => {
  const safeRows = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(newRows) || MIN_SIZE)))
  const safeColumns = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(newColumns) || MIN_SIZE)))
  if (newRows !== safeRows || newColumns !== safeColumns) { rows.value = safeRows; columns.value = safeColumns; return }
  resizeGrid(safeRows, safeColumns)
})
watch([rows, columns, cells, smartStyle, edgePreview], () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    rows: rows.value, columns: columns.value, cells: cells.value, style: smartStyle.value,
    match: edgePreview.value?.count ? edgePreview.value : undefined,
  }))
}, { deep: true })
watch(applyColourDirection, (enabled) => { if (enabled) applyDiversity.value = false })
watch(applyDiversity, (enabled) => { if (enabled) applyColourDirection.value = false })

function selectInventory(tile: Tile, activateBrush = true) {
  selectedTileId.value = tile.id
  if (activateBrush && remaining(tile) > 0) {
    brushTileId.value = brushTileId.value === tile.id ? null : tile.id
    setNotice(brushTileId.value ? 'selected' : 'selectionCancelled', brushTileId.value ? { name: tile.name } : undefined)
  }
}

function placeTile(index: number, tileId: string) {
  const tile = tileById.get(tileId)
  if (!tile) return
  const current = cells.value[index]
  if (current.tileId === tileId) return
  if (remaining(tile) <= 0) { setNotice('noGoodLeft', { name: tile.name }); return }
  cells.value[index] = { tileId, rotation: 0 }
  selectedTileId.value = tileId
  selectedCell.value = index
  if (!remaining(tile)) brushTileId.value = null
}

function quickPlace(tile: Tile) {
  if (remaining(tile) <= 0) { setNotice('noGoodLeft', { name: tile.name }); return }
  const emptyIndex = cells.value.findIndex((cell) => !cell.tileId)
  if (emptyIndex < 0) { setNotice('gridFull'); return }
  brushTileId.value = null
  placeTile(emptyIndex, tile.id)
}

function cellClicked(index: number) {
  if (brushTileId.value) { placeTile(index, brushTileId.value); return }
  selectedCell.value = index
  const tileId = cells.value[index]?.tileId
  if (tileId) selectedTileId.value = tileId
}

function startInventoryDrag(event: DragEvent, tile: Tile) {
  if (remaining(tile) <= 0) { event.preventDefault(); return }
  dragSource.value = { type: 'inventory', tileId: tile.id }
  event.dataTransfer?.setData('text/plain', tile.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}

function startCellDrag(event: DragEvent, index: number) {
  if (!cells.value[index]?.tileId) { event.preventDefault(); return }
  dragSource.value = { type: 'grid', index }
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function dropOnCell(index: number) {
  if (!dragSource.value) return
  if (dragSource.value.type === 'inventory') placeTile(index, dragSource.value.tileId)
  else {
    const sourceIndex = dragSource.value.index
    if (sourceIndex !== index) {
      const source = { ...cells.value[sourceIndex] }
      const target = { ...cells.value[index] }
      cells.value[index] = source
      cells.value[sourceIndex] = target
      selectedCell.value = index
    }
  }
  dragSource.value = null
}

function dropToInventory() { if (dragSource.value?.type === 'grid') clearCell(dragSource.value.index); dragSource.value = null }
function clearCell(index: number) { cells.value[index] = emptyCell(); if (selectedCell.value === index) selectedCell.value = null }

function rotateCell(index: number) {
  const cell = cells.value[index]
  if (!cell.tileId) return
  const turn = () => { cells.value[index] = { ...cells.value[index], rotation: cells.value[index].rotation + 90 } }
  if (!rotatingCells.value.has(index)) {
    rotatingCells.value = new Set(rotatingCells.value).add(index)
    requestAnimationFrame(turn)
  } else turn()
  window.clearTimeout(rotationTimers.get(index))
  rotationTimers.set(index, window.setTimeout(() => {
    const next = new Set(rotatingCells.value); next.delete(index); rotatingCells.value = next; rotationTimers.delete(index)
  }, 240))
}

function clearMosaic() { cells.value = Array.from({ length: rows.value * columns.value }, emptyCell); selectedCell.value = null; brushTileId.value = null; setNotice('cleared') }

function stepStyle(delta: number) {
  const index = patterns.indexOf(smartStyle.value)
  smartStyle.value = patterns[(index + delta + patterns.length) % patterns.length]
}

watch(smartStyle, () => generateComposition())

async function generateComposition(random = false) {
  if (isAnalysing.value) return
  isAnalysing.value = true
  setNotice('analysingMessage')
  try {
    const analysis = await ensureFeatures()
    const pattern = smartStyle.value
    const direction = applyColourDirection.value ? colourDirection.value : undefined
    const variety = applyDiversity.value ? diversity.value : undefined
    const generate = (run: number) => createSmartArrangement(
      inventory, analysis, rows.value, columns.value, run, direction, variety, pattern,
    )
    const run = random ? Math.floor(Math.random() * 10000) : styleRuns.get(pattern) ?? 0
    let next = generate(run)
    if (random) {
      // Stock or colour limits can make several variations identical.
      const unchanged = () => next.every((cell, i) => cell.tileId === cells.value[i].tileId
        && cell.rotation === cells.value[i].rotation % 360)
      for (let attempt = 1; attempt <= 5 && unchanged(); attempt++) next = generate(run + attempt)
      if (unchanged()) next.forEach(cell => { cell.rotation = (cell.rotation + 90) % 360 })
    } else {
      styleRuns.set(pattern, run + 1)
    }
    cells.value = next
    selectedCell.value = null
    brushTileId.value = null
    setNotice(random ? 'randomDone' : 'smartDone')
  } catch { setNotice('smartFailed') }
  finally { isAnalysing.value = false }
}

function toggleEdges() {
  const prior = edgePreview.value
  if (prior?.count) {
    cells.value = cells.value.map((cell, i) => ({ ...cell, rotation: prior.rotations[i] }))
    return
  }
  const rotations = cells.value.map(cell => cell.rotation)
  const result = matchEdges(cells.value, columns.value, features.value)
  const count = result.cells.filter((cell, i) => cell.rotation !== rotations[i]).length
  if (count) cells.value = result.cells
  edgePreview.value = {
    rotations, count,
    percent: result.before ? Math.round((1 - result.after / result.before) * 100) : 0,
  }
}

function imageForCell(cell: Cell) { const tile = cell.tileId ? tileById.get(cell.tileId) : null; return tile ? tileImage(tile) : null }
function cellLabel(cell: Cell, index: number) {
  const values = { row: Math.floor(index / columns.value) + 1, column: (index % columns.value) + 1 }
  return cell.tileId ? t('occupiedCell', { ...values, name: tileById.get(cell.tileId)?.name ?? '' }) : t('emptyCell', values)
}

onMounted(() => {
  void ensureFeatures()
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { brushTileId.value = null; selectedCell.value = null; setNotice('selectionCleared') }
    if ((event.key === 'Backspace' || event.key === 'Delete') && selectedCell.value !== null) {
      const target = event.target as HTMLElement | null
      if (target?.tagName !== 'INPUT') clearCell(selectedCell.value)
    }
  })
})
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <div><p class="eyebrow">{{ t('brandEyebrow') }}</p><h1>{{ t('brandTitle') }}</h1></div>
      </div>
      <div class="topbar-right">
        <div class="collection-totals" :aria-label="t('collectionTotals')">
          <div><strong>{{ totals.good }}</strong><span>{{ t('good') }}</span></div>
          <div><strong>{{ totals.bad }}</strong><span>{{ t('bad') }}</span></div>
          <div><strong>{{ inventory.length }}</strong><span>{{ t('designs') }}</span></div>
        </div>
        <label class="language-picker"><span>{{ t('language') }}</span><select v-model="locale"><option value="en">EN</option><option value="fr">FR</option><option value="es">ES</option></select></label>
      </div>
    </header>

    <main class="workspace">
      <aside class="composition-panel">
          <div class="composition-title">
            <p class="section-kicker">{{ t('workspace') }}</p><h2>{{ t('composition') }}</h2>
            <p class="physical-size">{{ footprint }} {{ t('footprint') }} · {{ area }} m²<br>{{ t('tileSize') }} · {{ placed }}/{{ rows * columns }} {{ t('placed') }}</p>
          </div>
          <div class="dimension-controls">
            <label>{{ t('rows') }} <input v-model.lazy.number="rows" inputmode="numeric" type="number" :min="MIN_SIZE" :max="MAX_SIZE" /></label><span>×</span>
            <label>{{ t('columns') }} <input v-model.lazy.number="columns" inputmode="numeric" type="number" :min="MIN_SIZE" :max="MAX_SIZE" /></label>
          </div>
          <div class="smart-style">
            <label for="style-picker">{{ t('styleLabel') }}</label>
            <button type="button" :aria-label="t('previousStyle')" :title="t('previousStyle')" @click="stepStyle(-1)">‹</button>
            <select id="style-picker" v-model="smartStyle">
              <option v-for="pattern in patterns" :key="pattern" :value="pattern">{{ t(pattern) }}</option>
            </select>
            <button type="button" :aria-label="t('nextStyle')" :title="t('nextStyle')" @click="stepStyle(1)">›</button>
          </div>
          <div class="composition-actions">
            <button class="action-button random" :disabled="isAnalysing" @click="generateComposition(true)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>{{ t('random') }}
            </button>
            <button class="action-button smart" :disabled="isAnalysing" @click="generateComposition()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8L12 3Z"/><path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14ZM5 2l.7 2.3L8 5l-2.3.7L5 8l-.7-2.3L2 5l2.3-.7L5 2Z"/></svg>
              {{ isAnalysing ? `${t('analysing')} ${analysisProgress.done}/${analysisProgress.total}` : t('smart') }}
            </button>
            <button class="action-button clear" :disabled="placed === 0" @click="clearMosaic">{{ t('clear') }}</button>
          </div>
            <div v-if="applyColourDirection" class="mix" aria-live="polite">
              {{ t('onBoard') }} · {{ paletteLabel(dominantPaletteColor) }} {{ mix.dominant }} · {{ paletteLabel(secondaryPaletteColor) }} {{ mix.secondary }}
              <span v-if="mix.other"> · {{ t('other') }} {{ mix.other }}</span>
              <strong v-if="mix.limited">{{ t('limited') }}</strong>
            </div>
          <label class="diversity-control"><span>{{ t('diversity') }}</span><input v-model.number="diversity" @input="applyDiversity = !applyColourDirection" type="range" min="10" max="100" step="5" /><output>{{ applyDiversity ? t('diversityValue', { value: diversity, count: diversityTarget }) : t('automatic') }}</output></label>
          <label class="apply-diversity"><input v-model="applyDiversity" type="checkbox" /><span>{{ t('applyDiversity') }}</span></label>
          <section class="colour-direction" :aria-label="t('colourDirection')">
            <div class="colour-direction-heading"><h3>{{ t('colourDirection') }}</h3><output>{{ paletteLabel(dominantPaletteColor) }} {{ dominance }}% · {{ paletteLabel(secondaryPaletteColor) }} {{ 100 - dominance }}%</output></div>
            <div class="palette-roles">
              <div class="palette-role">
                <span>{{ t('dominant') }}</span>
                <div class="palette-swatches" role="radiogroup" :aria-label="t('chooseDominant')">
                  <button v-for="option in paletteSwatches" :key="`dominant-${option.value}`" class="palette-swatch" :class="{ selected: dominantPaletteColor === option.value }" type="button" role="radio" :aria-checked="dominantPaletteColor === option.value" :title="t(option.label)" @click="selectPaletteColor('dominant', option.value)"><i :style="{ background: option.swatch }"></i><span class="sr-only">{{ t(option.label) }}</span></button>
                </div>
              </div>
              <div class="palette-role">
                <span>{{ t('secondary') }}</span>
                <div class="palette-swatches" role="radiogroup" :aria-label="t('chooseSecondary')">
                  <button v-for="option in paletteSwatches" :key="`secondary-${option.value}`" class="palette-swatch" :class="{ selected: secondaryPaletteColor === option.value }" type="button" role="radio" :aria-checked="secondaryPaletteColor === option.value" :title="t(option.label)" @click="selectPaletteColor('secondary', option.value)"><i :style="{ background: option.swatch }"></i><span class="sr-only">{{ t(option.label) }}</span></button>
                </div>
              </div>
            </div>
            <label class="dominance-control"><span>{{ t('dominantShare') }}</span><input v-model.number="dominance" type="range" min="20" max="80" step="5" /></label>
            <label class="apply-colour-direction"><input v-model="applyColourDirection" type="checkbox" /><span>{{ t('applyColourDirection') }}</span></label>
          </section>
          <p class="sr-only" aria-live="polite">{{ noticeText }}</p>
          <section class="composition-summary" :aria-label="t('compositionTiles')">
            <h3>{{ t('compositionTiles') }}</h3>
            <table v-if="compositionTiles.length">
              <thead><tr><th>{{ t('tileName') }}</th><th>{{ t('quantity') }}</th><th>{{ t('boxes') }}</th></tr></thead>
              <tbody><tr v-for="entry in compositionTiles" :key="entry.tile.id"><td>{{ entry.tile.name }}</td><td>{{ entry.count }}</td><td>{{ entry.tile.boxes.join(' · ') || t('noBox') }}</td></tr></tbody>
            </table>
            <p v-else>{{ t('noCompositionTiles') }}</p>
          </section>
      </aside>

      <aside class="inventory-panel" @dragover.prevent @drop="dropToInventory">
        <section class="inventory-section">
          <div class="panel-heading"><h2>{{ t('inventory') }}</h2><div class="inventory-heading-actions"><label class="metadata-toggle"><input v-model="showTileMetadata" type="checkbox" /><span>{{ t('showMetadata') }}</span></label><span class="result-count">{{ filteredInventory.length }}</span></div></div>
          <label class="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input v-model="search" type="search" :placeholder="t('searchPlaceholder')" /></label>
          <div class="segmented" :aria-label="t('filterInventory')">
            <button :class="{ active: stockFilter === 'available' }" @click="stockFilter = 'available'">{{ t('available') }}</button>
            <button :class="{ active: stockFilter === 'all' }" @click="stockFilter = 'all'">{{ t('all') }}</button>
            <button :class="{ active: stockFilter === 'unavailable' }" @click="stockFilter = 'unavailable'">{{ t('unavailable') }}</button>
          </div>
          <div class="color-filter" :aria-label="t('filterColor')">
            <button
              v-for="option in visibleColorFilters"
              :key="option.value"
              :class="{ active: colorFilter === option.value }"
              :disabled="option.value !== 'all' && !colorsReady"
              :title="t(option.label)"
              :aria-label="t(option.label)"
              @click="colorFilter = option.value"
            ><i :style="{ background: option.swatch }"></i></button>
          </div>
          <div class="inventory-list" :class="{ compact: !showTileMetadata }">
            <article v-for="tile in filteredInventory" :key="tile.id" class="inventory-card" :class="{ selected: selectedTileId === tile.id, depleted: remaining(tile) === 0, brushing: brushTileId === tile.id }" :draggable="remaining(tile) > 0" tabindex="0" @dragstart="startInventoryDrag($event, tile)" @click="selectInventory(tile)" @dblclick.stop.prevent="quickPlace(tile)" @keydown.enter="selectInventory(tile)">
              <div class="tile-thumb"><img v-if="tileImage(tile)" :src="tileImage(tile)!" :alt="tile.name" loading="lazy" draggable="false" /><span v-else>{{ tile.name.charAt(0) }}</span><b v-if="brushTileId === tile.id" class="brush-dot" :title="t('selectedToPlace')"></b></div>
              <div class="card-copy">
                <div class="card-title"><h3>{{ tile.name }}</h3><span v-if="showTileMetadata">{{ remaining(tile) }}/{{ tile.good }}</span></div>
                <template v-if="showTileMetadata"><p class="box-line"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 8-4 8 4-8 4-8-4Z"/><path d="m4 7 8 4v10l-8-4V7Zm16 0-8 4v10l8-4V7Z"/></svg>{{ tile.boxes.join(' · ') || t('noBox') }}</p>
                <div class="mini-counts"><span class="good">{{ tile.good }} {{ t('goodPlural') }}</span><span class="bad">{{ tile.bad }} {{ t('badPlural') }}</span></div></template>
              </div>
            </article>
            <p v-if="!filteredInventory.length" class="empty-list">{{ t('noResults') }}</p>
          </div>
        </section>
      </aside>

      <section class="detail-panel">
        <div class="mosaic-stage" :class="{ zoomed }">
          <div class="mosaic-frame" :style="{ '--columns': columns, '--rows': rows, '--aspect': `${columns} / ${rows}`, '--grid-max-width': `${78 * columns / rows}vh` }">
            <div class="measure measure-top"><span>{{ columns * 20 }} cm</span></div>
            <div class="measure measure-side"><span>{{ rows * 20 }} cm</span></div>
            <div class="mosaic-grid" @dragend="dragSource = null">
              <button v-for="(cell, index) in cells" :key="index" class="mosaic-cell" :class="{ occupied: cell.tileId, selected: selectedCell === index, suggested: idea?.index === index, rotating: rotatingCells.has(index) }" :draggable="Boolean(cell.tileId)" :aria-label="cellLabel(cell, index)" @click="cellClicked(index)" @dragstart="startCellDrag($event, index)" @dragover.prevent @drop.prevent="dropOnCell(index)">
                <img v-if="cell.tileId && imageForCell(cell)" :src="imageForCell(cell)!" :alt="tileById.get(cell.tileId)?.name" :style="{ transform: `rotate(${cell.rotation}deg)` }" draggable="false" />
                <img v-else-if="idea?.index === index && tileImage(idea.tile)" class="preview" alt="" :src="tileImage(idea.tile)!" :style="{ transform: `rotate(${idea.rotation}deg)` }" />
                <span v-else class="cell-number">{{ index + 1 }}</span>
                <span v-if="cell.tileId" class="cell-tools" @dblclick.stop.prevent><i :title="t('rotate')" @click.stop="rotateCell(index)">↻</i><i :title="t('remove')" @click.stop="clearCell(index)">×</i></span>
              </button>
            </div>
          </div>
        </div>
        <div class="board-tools">
          <div class="edge-tools">
            <button v-if="placed > 1" :disabled="(!colorsReady && !edgePreview?.count) || isAnalysing" @click="toggleEdges">
              {{ t(edgePreview?.count ? 'undoAlign' : 'align') }}
            </button>
            <span v-if="edgePreview" aria-live="polite">{{ edgePreview.count ? t('matched', { count: edgePreview.count, percent: edgePreview.percent }) : t('noMatch') }}</span>
            <button v-if="Math.max(rows, columns) >= 7" :aria-pressed="zoomed" @click="zoomed = !zoomed">{{ zoomed ? '−' : '+' }} {{ t('zoom') }}</button>
          </div>
          <div v-if="brushTileId" class="tool-row">
            <span>{{ t('selected', { name: tileById.get(brushTileId)!.name }) }}</span>
            <button @click="brushTileId = null">{{ t('cancelSelection') }}</button>
          </div>
          <div v-else-if="activeCell && selectedCell !== null" class="tool-row">
            <strong>{{ activeCell.name }}</strong>
            <button @click="rotateCell(selectedCell)">↻ {{ t('rotate') }}</button>
            <button @click="clearCell(selectedCell)">× {{ t('remove') }}</button>
          </div>
          <p v-else-if="!idea">{{ t('tap') }}</p>
          <div v-if="idea" class="tool-row tip" aria-live="polite">
            <img v-if="tileImage(idea.tile)" :src="tileImage(idea.tile)!" alt="" :style="{ transform: `rotate(${idea.rotation}deg)` }" />
            <span><strong>{{ t(idea.reason) }}</strong><br>{{ idea.tile.name }} · {{ t('location', { r: Math.floor(idea.index / columns) + 1, c: idea.index % columns + 1 }) }} · {{ idea.rotation }}°</span>
            <button v-if="ideas.length > 1" :aria-label="t('another')" :title="t('another')" @click="ideaIndex = (ideaIndex + 1) % ideas.length">⟳</button>
            <button class="accept" @click="acceptIdea">{{ t('place') }}</button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
