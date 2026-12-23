<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { maxDesigns, generateV1, type Recipe, type Applied, encodeComposition, decodeComposition, MIN_SIZE, MAX_SIZE, type Composition, type EdgePreview } from './replay'
import { interactiveTransform, initialAngle, projectBoard, readView, viewPath, views, type View } from './perspective'
import { matchEdges } from './edges'
import { inventory, tileById, tileImage } from './data/inventory'
import { motifColors, type PaletteColor } from './data/palette'
import { patterns, type Pattern, suggestMoves, analyseInventory } from './smart'
import type { ColourDirection } from './smart'
import type { Cell, ImageFeatures, Tile } from './types'

type Locale = 'en' | 'fr' | 'es'
type ColorFilter = 'all' | PaletteColor

const messages = {
  en: {
    viewLabel: 'Perspective', flat: 'Flat', floor: 'Floor', isometric: 'Isometric', interactive: 'Interactive', dragView: 'Drag to rotate and tilt', resetView: 'Reset view', pan: 'Pan',
    invalidLink: 'Invalid composition link. Your board is unchanged.',
    eclipse: 'Eclipse', tartan: 'Tartan', meander: 'Meander', atelier: 'Atelier', dunes: 'Dunes',
    windmill: 'Windmill', scallops: 'Scallops', hourglass: 'Hourglass', syncopation: 'Syncopation', portals: 'Portals',
    joinEdges: 'Continue the drawing',
    spiral: 'Spiral', arcade: 'Arcade', fault: 'Fault line', align: 'Match edges', undoAlign: 'Undo matching', noMatch: 'No closer match found', matched: '{count} rotations · {percent}% lower mismatch',
    automatic: 'Automatic', grout: 'Grout width', dimensions: 'Show dimensions',
    keepTiles: 'Keep tiles and leave new cells empty',
    varietyHelp: 'Fewer designs mean more repeats. Choose either a target count or a colour direction for the next composition.',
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
    brandTitle: 'Hidraulic workshop',
    composition: 'Composition',
    rows: 'Rows', columns: 'Columns', random: 'Random', smart: 'Smart', clear: 'Clear',
    cancelSelection: 'Cancel selection',
    master: 'Master', inventory: 'Inventory', searchPlaceholder: 'Search design or box…', filterInventory: 'Filter inventory',
    available: 'Available', all: 'All', unavailable: 'No good stock', selectedToPlace: 'Selected for placement',
    noBox: 'Box not specified', goodPlural: 'good', badPlural: 'damaged', noResults: 'No matching designs.',
    instruction: 'Drag a tile from the inventory, or select one and click a grid cell.',
    selected: '{name} selected. Click a cell to place it.', selectionCancelled: 'Placement selection cancelled.',
    noGoodLeft: 'There are no good {name} tiles left.', cleared: 'Mosaic cleared. All good stock is available again.',
    randomDone: 'Random composition generated within the good-stock limits.',
    centre: 'Start with a focal point',
    balance: 'Balance the opposite side',
    turn: 'Repeat a quarter turn away',
    echo: 'Echo the colour and texture',
    contrast: 'Add colour contrast',
    place: 'Place',
    another: 'Another idea',
    location: 'Row {r} · Col {c}',
    smartDone: 'Smart pattern created.',
    selectionCleared: 'Selection cleared.',
    occupiedCell: '{name}, row {row}, column {column}', emptyCell: 'Empty cell, row {row}, column {column}',
    rotate: 'Rotate 90°', remove: 'Remove', gridFull: 'There is no empty space in the mosaic.',
    filterColor: 'Filter by dominant colour', colorAll: 'All colours', colorRed: 'Red', colorOrange: 'Orange',
    colorYellow: 'Yellow', colorGreen: 'Green', colorBlue: 'Blue', colorPurple: 'Purple', colorNeutral: 'Neutral',
    colourDirection: 'Colour direction', dominant: 'Dominant', secondary: 'Secondary', dominantShare: 'Dominant share',
    chooseDominant: 'Choose dominant colour', chooseSecondary: 'Choose secondary colour',
    applyColourDirection: 'Apply colour direction when generating',
    actualDesigns: 'Distinct designs on the board', diversity: 'Distinct designs', diversityValue: '≈ {count}',
    applyDiversity: 'Set a target for distinct designs', showMetadata: 'Details', compositionTiles: 'In composition', noCompositionTiles: 'No tiles placed yet.',
    tileName: 'Tile', quantity: 'Count', boxes: 'Boxes',
  },
  fr: {
    viewLabel: 'Perspective', flat: 'Plan', floor: 'Sol', isometric: 'Isométrie', interactive: 'Interactive', dragView: 'Glissez pour tourner et incliner', resetView: 'Réinitialiser la vue', pan: 'Déplacer',
    invalidLink: 'Lien invalide. Votre composition est inchangée.',
    eclipse: 'Éclipse', tartan: 'Tartan', meander: 'Méandre', atelier: 'Atelier', dunes: 'Dunes',
    windmill: 'Moulin', scallops: 'Écailles', hourglass: 'Sablier', syncopation: 'Syncope', portals: 'Portails',
    joinEdges: 'Prolongez le dessin',
    spiral: 'Spirale', arcade: 'Arcades', fault: 'Faille', align: 'Raccorder les bords', undoAlign: 'Annuler les raccords', noMatch: 'Aucun meilleur raccord', matched: '{count} rotations · écart réduit de {percent} %',
    automatic: 'Automatique', grout: 'Largeur du joint', dimensions: 'Afficher les dimensions',
    keepTiles: 'Garder les carreaux et laisser les nouvelles cases vides',
    varietyHelp: 'Moins de motifs, plus de répétitions. Pour la prochaine composition, choisissez le nombre de motifs ou la direction chromatique.',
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
    brandTitle: 'Atelier hydraulique',
    composition: 'Composition',
    rows: 'Lignes', columns: 'Colonnes', random: 'Aléatoire', smart: 'Intelligente', clear: 'Vider',
    cancelSelection: 'Annuler la sélection',
    master: 'Maître', inventory: 'Inventaire', searchPlaceholder: 'Rechercher un motif ou une caisse…', filterInventory: "Filtrer l’inventaire",
    available: 'Disponibles', all: 'Tous', unavailable: 'Aucun bon', selectedToPlace: 'Sélectionné pour placer',
    noBox: 'Caisse non indiquée', goodPlural: 'bons', badPlural: 'abîmés', noResults: 'Aucun motif correspondant.',
    instruction: "Faites glisser un carreau depuis l’inventaire, ou sélectionnez-le puis cliquez sur une case.",
    selected: '{name} sélectionné. Cliquez sur une case pour le placer.', selectionCancelled: 'Sélection de placement annulée.',
    noGoodLeft: 'Il ne reste aucun carreau {name} en bon état.', cleared: 'Mosaïque vidée. Tout le stock en bon état est à nouveau disponible.',
    randomDone: 'Composition aléatoire générée dans les limites du stock en bon état.',
    centre: 'Créez un point focal',
    balance: 'Équilibrez le côté opposé',
    turn: 'Répétez à un quart de tour',
    echo: 'Reprenez la couleur et la texture',
    contrast: 'Ajoutez du contraste',
    place: 'Poser',
    another: 'Autre idée',
    location: 'Ligne {r} · Col {c}',
    smartDone: 'Motif intelligent créé.',
    selectionCleared: 'Sélection annulée.',
    occupiedCell: '{name}, ligne {row}, colonne {column}', emptyCell: 'Case vide, ligne {row}, colonne {column}',
    rotate: 'Tourner de 90°', remove: 'Retirer', gridFull: "Il n’y a aucune case vide dans la mosaïque.",
    filterColor: 'Filtrer par couleur dominante', colorAll: 'Toutes les couleurs', colorRed: 'Rouge', colorOrange: 'Orange',
    colorYellow: 'Jaune', colorGreen: 'Vert', colorBlue: 'Bleu', colorPurple: 'Violet', colorNeutral: 'Neutre',
    colourDirection: 'Direction chromatique', dominant: 'Dominante', secondary: 'Secondaire', dominantShare: 'Part dominante',
    chooseDominant: 'Choisir la couleur dominante', chooseSecondary: 'Choisir la couleur secondaire',
    applyColourDirection: 'Appliquer la direction chromatique à la génération',
    actualDesigns: 'Motifs différents dans la composition', diversity: 'Motifs différents', diversityValue: '≈ {count}',
    applyDiversity: 'Choisir le nombre de motifs', showMetadata: 'Détails', compositionTiles: 'Dans la composition', noCompositionTiles: 'Aucun carreau placé.',
    tileName: 'Carreau', quantity: 'Qté', boxes: 'Caisses',
  },
  es: {
    viewLabel: 'Perspectiva', flat: 'Planta', floor: 'Suelo', isometric: 'Isométrica', interactive: 'Interactiva', dragView: 'Arrastra para girar e inclinar', resetView: 'Restablecer vista', pan: 'Desplazar',
    invalidLink: 'Enlace no válido. Se conserva tu composición.',
    eclipse: 'Eclipse', tartan: 'Tartán', meander: 'Meandro', atelier: 'Taller', dunes: 'Dunas',
    windmill: 'Molino', scallops: 'Escamas', hourglass: 'Reloj de arena', syncopation: 'Síncopa', portals: 'Portales',
    joinEdges: 'Continúa el dibujo',
    spiral: 'Espiral', arcade: 'Arcada', fault: 'Falla', align: 'Ajustar bordes', undoAlign: 'Deshacer ajuste', noMatch: 'No se encontró un ajuste mejor', matched: '{count} giros · diferencia reducida un {percent} %',
    automatic: 'Automática', grout: 'Ancho de junta', dimensions: 'Mostrar cotas',
    keepTiles: 'Conservar las baldosas y dejar las casillas nuevas vacías',
    varietyHelp: 'Menos diseños significa más repeticiones. Para la próxima composición, elige el número de diseños o la dirección de color.',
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
    brandTitle: 'Taller hidráulico',
    composition: 'Composición',
    rows: 'Filas', columns: 'Columnas', random: 'Aleatorio', smart: 'Inteligente', clear: 'Vaciar',
    cancelSelection: 'Cancelar selección',
    master: 'Maestro', inventory: 'Inventario', searchPlaceholder: 'Buscar diseño o caja…', filterInventory: 'Filtrar inventario',
    available: 'Disponibles', all: 'Todos', unavailable: 'Sin buenos', selectedToPlace: 'Seleccionado para colocar',
    noBox: 'Caja sin indicar', goodPlural: 'buenos', badPlural: 'malos', noResults: 'No hay diseños que coincidan.',
    instruction: 'Arrastra una pieza del inventario o selecciónala y haz clic en una celda.',
    selected: '{name} seleccionado. Haz clic en una celda para colocarlo.', selectionCancelled: 'Selección de colocación cancelada.',
    noGoodLeft: 'No quedan piezas buenas de {name}.', cleared: 'Mosaico vaciado. Todo el stock bueno vuelve a estar disponible.',
    randomDone: 'Composición aleatoria generada respetando el stock bueno.',
    centre: 'Crea un punto focal',
    balance: 'Equilibra el lado opuesto',
    turn: 'Repite a un cuarto de vuelta',
    echo: 'Repite el color y la textura',
    contrast: 'Añade contraste de color',
    place: 'Colocar',
    another: 'Otra idea',
    location: 'Fila {r} · Col {c}',
    smartDone: 'Patrón inteligente creado.',
    selectionCleared: 'Selección cancelada.',
    occupiedCell: '{name}, fila {row}, columna {column}', emptyCell: 'Hueco vacío, fila {row}, columna {column}',
    rotate: 'Girar 90°', remove: 'Quitar', gridFull: 'No hay ningún hueco vacío en el mosaico.',
    filterColor: 'Filtrar por color dominante', colorAll: 'Todos los colores', colorRed: 'Rojo', colorOrange: 'Naranja',
    colorYellow: 'Amarillo', colorGreen: 'Verde', colorBlue: 'Azul', colorPurple: 'Morado', colorNeutral: 'Neutro',
    colourDirection: 'Dirección de color', dominant: 'Dominante', secondary: 'Secundario', dominantShare: 'Proporción dominante',
    chooseDominant: 'Elegir color dominante', chooseSecondary: 'Elegir color secundario',
    applyColourDirection: 'Aplicar la dirección de color al generar',
    actualDesigns: 'Diseños distintos en la composición', diversity: 'Diseños distintos', diversityValue: '≈ {count}',
    applyDiversity: 'Fijar el número de diseños distintos', showMetadata: 'Detalles', compositionTiles: 'En la composición', noCompositionTiles: 'Aún no hay piezas colocadas.',
    tileName: 'Pieza', quantity: 'Cant.', boxes: 'Cajas',
  },
} as const

type MessageKey = keyof typeof messages.en

function detectLocale(): Locale {
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const candidate of candidates) {
    const code = candidate.toLowerCase().split('-')[0]
    if (code === 'en' || code === 'fr' || code === 'es') return code
  }
  return 'en'
}

const locale = detectLocale()
document.documentElement.lang = locale
document.title = messages[locale].brandTitle
function t(key: MessageKey, values: Record<string, string | number> = {}) {
  return Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), messages[locale][key] as string)
}

const STORAGE_KEY = 'workshop-composition'
const currentPath = () => location.pathname + location.search + location.hash
const shared = decodeComposition(currentPath())
const invalidLink = ref(location.pathname !== '/' && !shared)

function emptyCell(): Cell { return { tileId: null, rotation: 0 } }

function initialState(): Composition {
  if (shared) return shared
  try {
    const local = decodeComposition(localStorage.getItem(STORAGE_KEY) ?? '')
    if (local) return local
  } catch { /* URLs remain usable without browser storage. */ }
  return decodeComposition('/frames/studio')!
}

const saved = initialState()
const showDimensions = ref(false)
const zoom = ref(1)
const pan = ref(true)
watch(zoom, () => { pan.value = true })
const frame = ref<HTMLElement | null>(null)

const camera = readView(location.search)
const view = ref<View>(camera.view)
const tilt = ref(camera.tilt)
const rotation = ref(camera.rotation)
const flat = computed(() => view.value === 'flat')
const surface = ref<HTMLElement | null>(null)
const angleOutput = ref<HTMLOutputElement | null>(null)
let drag: { id: number; x: number; y: number; speed: number; tilt: number; rotation: number } | null = null
let orbitFrame = 0

function clampTilt(value: number) { return Math.max(0, Math.min(75, value)) }
function wrapAngle(value: number) { return ((value + 180) % 360 + 360) % 360 - 180 }
function formatAngles(yaw: number, pitch: number) { return `${Math.round(yaw)}° · ${Math.round(pitch)}°` }

function setAngle(pitch: number, yaw: number) {
  tilt.value = Number(clampTilt(pitch).toFixed(2))
  rotation.value = Number(wrapAngle(yaw).toFixed(2))
}

function startOrbit(event: PointerEvent) {
  if (zoom.value > 1 && pan.value && window.matchMedia('(width < 960px)').matches) return
  if (drag || !event.isPrimary || event.button !== 0) return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  const speed = 180 / Math.max(260, Math.min(700, target.clientWidth))
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, speed, tilt: tilt.value, rotation: rotation.value }
}

// Keep pointer motion out of Vue's tile and inventory render loops.
function paintOrbit() {
  orbitFrame = 0
  if (!drag || !surface.value || !angleOutput.value) return
  surface.value.style.transform = interactiveTransform(drag.tilt, drag.rotation)
  const label = formatAngles(drag.rotation, drag.tilt)
  if (angleOutput.value.textContent !== label) angleOutput.value.textContent = label
}

function orbit(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  drag.tilt = clampTilt(drag.tilt + (drag.y - event.clientY) * drag.speed / 2)
  drag.rotation = wrapAngle(drag.rotation - (event.clientX - drag.x) * drag.speed)
  drag.x = event.clientX
  drag.y = event.clientY
  if (!orbitFrame) orbitFrame = requestAnimationFrame(paintOrbit)
}

function cancelOrbit() {
  cancelAnimationFrame(orbitFrame)
  orbitFrame = 0
  drag = null
}

function endOrbit(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return
  if (event.type === 'pointerup') orbit(event)
  setAngle(drag.tilt, drag.rotation)
  cancelOrbit()
  // Also restore the committed pose if a drag ended exactly where it began.
  if (surface.value) surface.value.style.transform = interactiveTransform(tilt.value, rotation.value)
  if (angleOutput.value) angleOutput.value.textContent = formatAngles(rotation.value, tilt.value)
}

onBeforeUnmount(cancelOrbit)

async function revealBoard() {
  if (window.matchMedia('(width < 960px)').matches) {
    await nextTick()
    frame.value?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
}

function selectView(option: View) {
  view.value = option
  void revealBoard()
}

async function toggleZoom() {
  zoom.value = zoom.value > 1 ? 1 : 2
  await nextTick()
  const stage = frame.value?.parentElement
  if (stage) stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2, (stage.scrollHeight - stage.clientHeight) / 2)
  void revealBoard()
}

function orbitKey(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) return
  event.preventDefault()
  if (event.key === 'Home') return resetView()
  const step = event.shiftKey ? 15 : 5
  setAngle(tilt.value + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0),
    rotation.value - (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0))
}

function resetView() {
  setAngle(initialAngle.tilt, initialAngle.rotation)
  zoom.value = 1
  void revealBoard()
}

watch(view, () => {
  cancelOrbit()
  zoom.value = 1
  selectedCell.value = null
  brushTileId.value = null
  dragSource.value = null
}, { flush: 'sync' })

async function zoomAtPointer(event: WheelEvent) {
  // Leave native page zoom, horizontal scrolling and touch layouts alone.
  if (!event.deltaY || event.ctrlKey || event.metaKey || event.shiftKey
    || !window.matchMedia('(min-width: 960px) and (any-pointer: fine)').matches) return
  const board = frame.value
  if (!board) return
  event.preventDefault()
  const stage = event.currentTarget as HTMLElement
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? stage.clientHeight : 1
  const factor = Math.exp(-event.deltaY * unit / 600)
  const next = Math.min(5, Math.max(1, zoom.value * factor))
  if (next === zoom.value) return

  const before = board.getBoundingClientRect()
  const x = (event.clientX - before.left) / before.width
  const y = (event.clientY - before.top) / before.height
  zoom.value = next
  await nextTick()
  const after = board.getBoundingClientRect()
  stage.scrollBy(after.left + x * after.width - event.clientX, after.top + y * after.height - event.clientY)
}

const grout = ref(saved.grout)
const keepTiles = ref(false)
const rows = ref(saved.rows)
const columns = ref(saved.columns)
const cells = ref<Cell[]>(saved.cells)
const edgePreview = ref<EdgePreview | null>(saved.match)
// Resizing is reversible until the next tile edit. Hidden cells do not consume stock.
let resizeSource: { rows: number; columns: number; cells: Cell[]; variation: Recipe['variation'] } | null = null
// Every edit ends the comparison. A match sets the new snapshot after applying its turns.
watch(cells, () => { edgePreview.value = null; resizeSource = null }, { deep: true, flush: 'sync' })
const search = ref('')
const stockFilter = ref<'available' | 'all' | 'unavailable'>('available')
const colorFilter = ref<ColorFilter>('all')
const dominantPaletteColor = ref<PaletteColor>(saved.dominant)
const secondaryPaletteColor = ref<PaletteColor>(saved.secondary)
const dominance = ref(saved.dominance)
const applyColourDirection = ref(saved.mode === 'colour')
const designs = ref(saved.designs)
const applyDiversity = ref(saved.mode === 'diversity')
const showTileMetadata = ref(false)
const brushTileId = ref<string | null>(null)
const selectedCell = ref<number | null>(null)
const dragSource = ref<{ type: 'inventory'; tileId: string } | { type: 'grid'; index: number } | null>(null)
const rotatingCells = ref(new Set<number>())
const rotationTimers = new Map<number, number>()
const features = shallowRef<Record<string, ImageFeatures>>({})
const variation = ref<Recipe['variation']>(saved.variation)
const styleRuns = new Map<Pattern, number>()
if (typeof saved.variation === 'number') styleRuns.set(saved.style, saved.variation + 1)
const smartStyle = ref<Pattern>(saved.style)
const notice = ref<{ key: MessageKey; values?: Record<string, string | number> }>({ key: 'instruction' })
const noticeText = computed(() => t(notice.value.key, notice.value.values))

function setNotice(key: MessageKey, values?: Record<string, string | number>) { notice.value = { key, values } }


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
const numberFormatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
// Physical dimensions in millimetres. Grout only runs between tiles.
const extent = (count: number) => count * 200 + (count - 1) * grout.value
const boardWidth = computed(() => extent(columns.value))
const boardHeight = computed(() => extent(rows.value))
const jointCentre = (index: number) => index * (200 + grout.value) - grout.value / 2
const projection = computed(() => projectBoard(boardWidth.value, boardHeight.value, view.value, tilt.value, rotation.value))
const boardStyle = computed(() => ({
  '--columns': columns.value, '--rows': rows.value, '--zoom': zoom.value,
  '--aspect': projection.value.aspect,
  '--grid-max-width': `${78 * projection.value.aspect}vh`,
  '--half-joint-x': `${50 * grout.value / boardWidth.value}%`,
  '--half-joint-y': `${50 * grout.value / boardHeight.value}%`,
}))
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
const designLimit = computed(() => maxDesigns(rows.value * columns.value))
const designLabel = computed(() => applyDiversity.value
  ? t('diversityValue', { count: Math.min(designs.value, designLimit.value) }) : t('automatic'))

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

const selectedTileId = computed(() => brushTileId.value ?? activeCell.value?.id)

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
    const matchesSearch = !query || normalize(`${tile.name} ${tile.stockName} ${tile.boxes.join(' ')}`).includes(query)
    const matchesStock = stockFilter.value === 'all' || (stockFilter.value === 'available' && tile.good > 0) || (stockFilter.value === 'unavailable' && tile.good === 0)
    const matchesColor = colorFilter.value === 'all' || tileColor(tile) === colorFilter.value
    return matchesSearch && matchesStock && matchesColor
  })
})

function preserveGrid(newRows: number, newColumns: number, previousRows: number, previousColumns: number) {
  const source = resizeSource ?? { rows: previousRows, columns: previousColumns, cells: cells.value, variation: variation.value }
  const resized = Array.from({ length: newRows * newColumns }, emptyCell)
  for (let row = 0; row < Math.min(source.rows, newRows); row += 1) {
    for (let column = 0; column < Math.min(source.columns, newColumns); column += 1) {
      resized[row * newColumns + column] = source.cells[row * source.columns + column]
    }
  }
  cells.value = resized
  resizeSource = source
  variation.value = source.variation === 'studio' && (newRows !== 6 || newColumns !== 6) ? 0 : source.variation
}

watch([rows, columns], ([height, width], [oldHeight, oldWidth]) => {
  zoom.value = 1
  selectedCell.value = null
  if (keepTiles.value) {
    preserveGrid(height, width, oldHeight, oldWidth)
    return
  }
  // Resizing uses the same variation, so dragging back restores the pattern.
  // The hand-laid opening board has no variable-size recipe.
  generateComposition(false, variation.value === 'studio' ? 0 : variation.value)
})

const recipe = computed<Recipe>(() => ({
  rows: rows.value, columns: columns.value, style: smartStyle.value, variation: variation.value,
  mode: applyColourDirection.value ? 'colour' : applyDiversity.value ? 'diversity' : 'auto',
  designs: Math.min(designs.value, designLimit.value), dominant: dominantPaletteColor.value, secondary: secondaryPaletteColor.value,
  dominance: dominance.value,
}))
function activeSettings(value: Recipe): Applied {
  const { mode, designs, dominant, secondary, dominance } = value
  if (mode === 'colour') return { mode, dominant, secondary, dominance }
  return mode === 'diversity' ? { mode, designs } : { mode }
}

const applied = shallowRef(saved.applied ?? activeSettings(saved))
const snapshot = computed(() => encodeComposition({
  ...recipe.value, grout: grout.value, cells: cells.value, match: edgePreview.value,
  applied: applied.value.mode === 'diversity'
    ? { mode: 'diversity', designs: Math.min(applied.value.designs, designLimit.value) } : applied.value,
}))

// Keep continuous slider and keyboard input below browser history rate limits.
// Save the draft independently so a rejected history write never loses an edit.
let linkTimer: number | undefined
let lastWrite = -Infinity
function syncLink(retry = true) {
  window.clearTimeout(linkTimer)
  if (invalidLink.value) return
  const path = viewPath(snapshot.value, view.value, tilt.value, rotation.value)
  if (currentPath() === path) return
  try {
    history.replaceState(history.state, '', path)
    lastWrite = performance.now()
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
    if (retry) linkTimer = window.setTimeout(() => syncLink(false), 1000)
  }
}

function scheduleLink() {
  window.clearTimeout(linkTimer)
  if (performance.now() - lastWrite >= 350) syncLink()
  else linkTimer = window.setTimeout(syncLink, 350)
}

// Opening a shared composition leaves the local draft alone until the first edit.
syncLink()
onBeforeUnmount(() => window.clearTimeout(linkTimer))
watch([view, tilt, rotation], scheduleLink)
watch(snapshot, code => {
  invalidLink.value = false
  try { localStorage.setItem(STORAGE_KEY, code) } catch { /* Storage may be disabled. */ }
  scheduleLink()
}, { flush: 'post' })

watch(applyColourDirection, (enabled) => { if (enabled) applyDiversity.value = false })
watch(applyDiversity, (enabled) => { if (enabled) applyColourDirection.value = false })

function selectInventory(tile: Tile) {
  if (remaining(tile) <= 0) return
  view.value = 'flat'
  selectedCell.value = null
  brushTileId.value = brushTileId.value === tile.id ? null : tile.id
  setNotice(brushTileId.value ? 'selected' : 'selectionCancelled', brushTileId.value ? { name: tile.name } : undefined)
}

function placeTile(index: number, tileId: string) {
  const tile = tileById.get(tileId)
  if (!tile) return
  const current = cells.value[index]
  if (current.tileId === tileId) return
  if (remaining(tile) <= 0) { setNotice('noGoodLeft', { name: tile.name }); return }
  cells.value[index] = { tileId, rotation: 0 }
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
  if (selectedCell.value === index) {
    selectedCell.value = null
    brushTileId.value = null
    setNotice('selectionCleared')
  } else if (brushTileId.value) {
    placeTile(index, brushTileId.value)
  } else {
    selectedCell.value = index
  }
}

function startInventoryDrag(event: DragEvent, tile: Tile) {
  if (remaining(tile) <= 0) { event.preventDefault(); return }
  view.value = 'flat'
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
  const board = cells.value
  const turn = () => {
    if (cells.value !== board || board[index].tileId !== cell.tileId) return
    board[index] = { ...board[index], rotation: board[index].rotation + 90 }
  }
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

function generateComposition(random = false, variationOverride?: number) {
  const pattern = smartStyle.value
  let run = variationOverride ?? (random ? Math.floor(Math.random() * 10000) : (styleRuns.get(pattern) ?? 0) % 1000000000)
  const generate = () => generateV1({ ...recipe.value, variation: run })
  let next = generate()
  if (random) {
    // Stock or colour limits can make several variations identical.
    const unchanged = () => next.every((cell, i) => cell.tileId === cells.value[i].tileId
      && cell.rotation === cells.value[i].rotation % 360)
    for (let attempt = 1; attempt <= 5 && unchanged(); attempt++) {
      run++
      next = generate()
    }
    if (unchanged()) next.forEach(cell => { cell.rotation = (cell.rotation + 90) % 360 })
  }
  applied.value = activeSettings(recipe.value)
  styleRuns.set(pattern, run + 1)
  variation.value = run
  cells.value = next
  selectedCell.value = null
  brushTileId.value = null
  setNotice(random ? 'randomDone' : 'smartDone')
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
  void analyseInventory(inventory).then(result => { features.value = result })
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { brushTileId.value = null; selectedCell.value = null; setNotice('selectionCleared') }
    if ((event.key === 'Backspace' || event.key === 'Delete') && selectedCell.value !== null) {
      const target = event.target as HTMLElement | null
      if (target?.matches('.mosaic-cell')) {
        event.preventDefault()
        clearCell(selectedCell.value)
      }
    }
  })
})
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <h1>{{ t('brandTitle') }}</h1>
    </header>

    <main class="workspace">
      <div class="sidebar">
        <aside class="composition-panel">
          <div class="composition-title">
            <h2>{{ t('composition') }}</h2>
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
            <button class="action-button random" @click="generateComposition(true)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>{{ t('random') }}
            </button>
            <button class="action-button smart" @click="generateComposition()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8L12 3Z"/><path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14ZM5 2l.7 2.3L8 5l-2.3.7L5 8l-.7-2.3L2 5l2.3-.7L5 2Z"/></svg>
              {{ t('smart') }}
            </button>
            <button class="action-button clear" :disabled="placed === 0" @click="clearMosaic">{{ t('clear') }}</button>
          </div>
          <div class="dimension-controls">
            <label>
              <span>{{ t('rows') }}</span>
              <input v-model.number="rows" type="range" :min="MIN_SIZE" :max="MAX_SIZE" />
              <output>{{ rows }}</output>
            </label>
            <label>
              <span>{{ t('columns') }}</span>
              <input v-model.number="columns" type="range" :min="MIN_SIZE" :max="MAX_SIZE" />
              <output>{{ columns }}</output>
            </label>
            <label>
              <span>{{ t('grout') }}</span>
              <input v-model.number="grout" type="range" min="0" max="2" step="0.5" :aria-valuetext="`${numberFormatter.format(grout)} mm`" />
              <output>{{ numberFormatter.format(grout) }} mm</output>
            </label>
          </div>
          <label class="keep-tiles">
            <input v-model="keepTiles" type="checkbox" />
            <span>{{ t('keepTiles') }}</span>
          </label>
          <div class="edge-tools">
            <button :disabled="placed < 2 || (!colorsReady && !edgePreview?.count)" @click="toggleEdges">
              {{ t(edgePreview?.count ? 'undoAlign' : 'align') }}
            </button>
            <span v-if="edgePreview" aria-live="polite">{{ edgePreview.count ? t('matched', { count: edgePreview.count, percent: edgePreview.percent }) : t('noMatch') }}</span>
            <button v-if="Math.max(rows, columns) >= 7 || zoom > 1" :aria-pressed="zoom > 1" @click="toggleZoom">{{ zoom > 1 ? '−' : '+' }} {{ t('zoom') }}</button>
            <button v-if="view === 'interactive' && zoom > 1" class="pan-toggle" :aria-pressed="pan" @click="pan = !pan">{{ t('pan') }}</button>
            <button class="dimension-toggle" :disabled="!flat" :aria-pressed="flat && showDimensions" :aria-label="t('dimensions')" :title="t('dimensions')" @click="showDimensions = !showDimensions">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2" y="7" width="20" height="10" rx="1" />
                <path d="M6 7v5m4-5v3m4-3v5m4-5v3" />
              </svg>
            </button>
          </div>
          <div class="variety">
            <label class="apply-diversity"><input v-model="applyDiversity" type="checkbox" /><span>{{ t('applyDiversity') }}</span></label>
            <label class="diversity-control">
              <span>{{ t('diversity') }}</span>
              <input :value="Math.min(designs, designLimit)" type="range" min="1" :max="designLimit" step="1"
                :disabled="!applyDiversity || designLimit === 1" aria-describedby="variety-help" :aria-valuetext="designLabel"
                @input="designs = ($event.target as HTMLInputElement).valueAsNumber" />
              <output>{{ designLabel }}</output>
            </label>
            <p id="variety-help">{{ t('varietyHelp') }}</p>
            <p v-if="applyDiversity" aria-live="polite">{{ t('actualDesigns') }} · {{ usedCounts.size }}</p>
          </div>
          <div class="colour-direction">
            <label class="apply-colour-direction"><input v-model="applyColourDirection" type="checkbox" /><span>{{ t('applyColourDirection') }}</span></label>
            <fieldset :disabled="!applyColourDirection">
              <legend class="sr-only">{{ t('colourDirection') }}</legend>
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
              <output>{{ paletteLabel(dominantPaletteColor) }} {{ dominance }}% · {{ paletteLabel(secondaryPaletteColor) }} {{ 100 - dominance }}%</output>
            </fieldset>
            <div v-if="applyColourDirection" class="mix" aria-live="polite">
              {{ t('onBoard') }} · {{ paletteLabel(dominantPaletteColor) }} {{ mix.dominant }} · {{ paletteLabel(secondaryPaletteColor) }} {{ mix.secondary }}
              <span v-if="mix.other"> · {{ t('other') }} {{ mix.other }}</span>
              <strong v-if="mix.limited">{{ t('limited') }}</strong>
            </div>
          </div>
          <p class="sr-only" aria-live="polite">{{ noticeText }}</p>
          <section class="view-controls">
            <h3 id="perspective-heading">{{ t('viewLabel') }}</h3>
            <div class="view-picker" role="group" aria-labelledby="perspective-heading">
              <button v-for="option in views" :key="option" :aria-pressed="view === option" @click="selectView(option)">{{ t(option) }}</button>
            </div>
            <div v-if="view === 'interactive'" class="orbit-tools">
              <span>{{ t('dragView') }}</span>
              <output ref="angleOutput">{{ formatAngles(rotation, tilt) }}</output>
              <button :title="t('resetView')" :aria-label="t('resetView')" @click="resetView">↺</button>
            </div>
          </section>
          <details class="composition-summary">
            <summary>{{ t('compositionTiles') }}</summary>
            <table v-if="compositionTiles.length">
              <thead><tr><th>{{ t('tileName') }}</th><th>{{ t('quantity') }}</th><th>{{ t('boxes') }}</th></tr></thead>
              <tbody><tr v-for="entry in compositionTiles" :key="entry.tile.id"><td>{{ entry.tile.name }}</td><td>{{ entry.count }}</td><td>{{ entry.tile.boxes.join(' · ') || t('noBox') }}</td></tr></tbody>
            </table>
            <p v-else>{{ t('noCompositionTiles') }}</p>
          </details>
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
              <article v-for="tile in filteredInventory" :key="tile.id" class="inventory-card" :class="{ selected: selectedTileId === tile.id, depleted: remaining(tile) === 0, brushing: brushTileId === tile.id }" :draggable="remaining(tile) > 0" tabindex="0" @dragstart="startInventoryDrag($event, tile)" @dragend="dragSource = null" @click="selectInventory(tile)" @dblclick.stop.prevent="quickPlace(tile)" @keydown.enter="selectInventory(tile)">
                <div class="tile-thumb"><img v-if="tileImage(tile)" :src="tileImage(tile)!" :alt="tile.name" loading="lazy" draggable="false" /><span v-else>{{ tile.name.charAt(0) }}</span><b v-if="brushTileId === tile.id" class="brush-dot" :title="t('selectedToPlace')"></b></div>
                <div class="card-copy">
                  <div class="card-title"><h3>{{ tile.name }}</h3><span v-if="showTileMetadata">{{ remaining(tile) }}/{{ tile.good }}</span></div>
                  <template v-if="showTileMetadata"><p class="box-line">{{ tile.stockName }} · <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 8-4 8 4-8 4-8-4Z"/><path d="m4 7 8 4v10l-8-4V7Zm16 0-8 4v10l8-4V7Z"/></svg>{{ tile.boxes.join(' · ') || t('noBox') }}</p>
                  <div class="mini-counts"><span class="good">{{ tile.good }} {{ t('goodPlural') }}</span><span class="bad">{{ tile.bad }} {{ t('badPlural') }}</span></div></template>
                </div>
              </article>
              <p v-if="!filteredInventory.length" class="empty-list">{{ t('noResults') }}</p>
            </div>
          </section>
        </aside>
      </div>

      <section class="detail-panel">
        <div class="mosaic-stage" :class="{ zoomed: zoom > 1, measured: flat && showDimensions, projected: !flat, interactive: view === 'interactive' }" @wheel="zoomAtPointer">
          <div ref="frame" class="mosaic-frame" :style="boardStyle">
            <div v-if="flat && showDimensions" class="measure measure-top"><span>{{ numberFormatter.format(boardWidth / 10) }} cm</span></div>
            <div v-if="flat && showDimensions" class="measure measure-side"><span>{{ numberFormatter.format(boardHeight / 10) }} cm</span></div>
            <div ref="surface" class="tile-surface" :style="projection.style" :inert="!flat">
              <div class="mosaic-grid" @dragend="dragSource = null">
                <button v-for="(cell, index) in cells" :key="index" class="mosaic-cell" :aria-pressed="selectedCell === index" :class="{ occupied: cell.tileId, selected: selectedCell === index, suggested: flat && idea?.index === index, rotating: rotatingCells.has(index) }" :draggable="Boolean(cell.tileId)" :aria-label="cellLabel(cell, index)" @click="cellClicked(index)" @dragstart="startCellDrag($event, index)" @dragover.prevent @drop.prevent="dropOnCell(index)">
                  <img v-if="cell.tileId && imageForCell(cell)" :src="imageForCell(cell)!" :alt="tileById.get(cell.tileId)?.name" :style="{ transform: `rotate(${cell.rotation}deg)` }" draggable="false" />
                  <img v-else-if="flat && idea?.index === index && tileImage(idea.tile)" class="preview" alt="" :src="tileImage(idea.tile)!" :style="{ transform: `rotate(${idea.rotation}deg)` }" />
                  <span v-else class="cell-number">{{ index + 1 }}</span>
                  <span v-if="cell.tileId" class="cell-tools" @dblclick.stop.prevent><i :title="t('rotate')" @click.stop="rotateCell(index)">↻</i><i :title="t('remove')" @click.stop="clearCell(index)">×</i></span>
                </button>
              </div>
              <!-- Antialiased joints remain visible even below a single screen pixel. -->
              <svg v-if="grout" class="grout" aria-hidden="true" :viewBox="`0 0 ${boardWidth} ${boardHeight}`" :stroke-width="grout" preserveAspectRatio="none">
                <line v-for="i in columns - 1" :key="`x${i}`" :x1="jointCentre(i)" :x2="jointCentre(i)" y1="0" :y2="boardHeight" />
                <line v-for="i in rows - 1" :key="`y${i}`" :y1="jointCentre(i)" :y2="jointCentre(i)" x1="0" :x2="boardWidth" />
              </svg>
            </div>
            <div v-if="view === 'interactive'" class="orbit" :class="{ panning: pan && zoom > 1 }" tabindex="0" role="group" :aria-label="t('dragView')"
              @pointerdown="startOrbit" @pointermove="orbit" @pointerup="endOrbit" @pointercancel="endOrbit" @lostpointercapture="endOrbit" @keydown="orbitKey" />
          </div>
        </div>
        <div class="board-tools">
          <p v-if="invalidLink" role="alert">{{ t('invalidLink') }}</p>
          <div v-if="brushTileId" class="tool-row">
            <span>{{ t('selected', { name: tileById.get(brushTileId)!.name }) }}</span>
            <button @click="brushTileId = null">{{ t('cancelSelection') }}</button>
          </div>
          <div v-else-if="activeCell && selectedCell !== null" class="tool-row">
            <strong>{{ activeCell.name }}</strong>
            <button @click="rotateCell(selectedCell)">↻ {{ t('rotate') }}</button>
            <button @click="clearCell(selectedCell)">× {{ t('remove') }}</button>
          </div>
          <div v-if="flat && idea" class="tool-row tip" aria-live="polite">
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
