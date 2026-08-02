<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { inventory, tileById, tileImage, totals } from './data/inventory'
import { analyseInventory, createSmartArrangement } from './smart'
import type { Cell, ImageFeatures, Tile } from './types'

type Locale = 'en' | 'fr' | 'es'
type ColorFilter = 'all' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'neutral'

const messages = {
  en: {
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
    randomShortage: 'All {count} good tiles have been placed; the remaining cells have no available stock.',
    randomDone: 'Random composition generated within the good-stock limits.',
    analysingMessage: 'Analysing colour, contrast, geometry and symmetry…',
    smartDone: 'Smart composition created using visual variety, a colour flow and radial orientation.',
    smartFailed: 'The image analysis could not be completed. Try a random composition.', selectionCleared: 'Selection cleared.',
    occupiedCell: '{name}, row {row}, column {column}', emptyCell: 'Empty cell, row {row}, column {column}',
    rotate: 'Rotate 90°', remove: 'Remove', language: 'Language', gridFull: 'There is no empty space in the mosaic.',
    filterColor: 'Filter by dominant colour', colorAll: 'All colours', colorRed: 'Red', colorOrange: 'Orange',
    colorYellow: 'Yellow', colorGreen: 'Green', colorBlue: 'Blue', colorPurple: 'Purple', colorNeutral: 'Neutral',
  },
  fr: {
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
    randomShortage: 'Les {count} carreaux en bon état ont tous été placés ; les cases restantes sont sans stock.',
    randomDone: 'Composition aléatoire générée dans les limites du stock en bon état.',
    analysingMessage: 'Analyse de la couleur, du contraste, de la géométrie et de la symétrie…',
    smartDone: 'Composition intelligente créée avec variété visuelle, progression chromatique et orientation radiale.',
    smartFailed: "L’analyse des images n’a pas pu être terminée. Essayez une composition aléatoire.", selectionCleared: 'Sélection annulée.',
    occupiedCell: '{name}, ligne {row}, colonne {column}', emptyCell: 'Case vide, ligne {row}, colonne {column}',
    rotate: 'Tourner de 90°', remove: 'Retirer', language: 'Langue', gridFull: "Il n’y a aucune case vide dans la mosaïque.",
    filterColor: 'Filtrer par couleur dominante', colorAll: 'Toutes les couleurs', colorRed: 'Rouge', colorOrange: 'Orange',
    colorYellow: 'Jaune', colorGreen: 'Vert', colorBlue: 'Bleu', colorPurple: 'Violet', colorNeutral: 'Neutre',
  },
  es: {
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
    randomShortage: 'Se han colocado las {count} piezas buenas disponibles; los huecos restantes no tienen stock.',
    randomDone: 'Composición aleatoria generada respetando el stock bueno.',
    analysingMessage: 'Analizando color, contraste, geometría y simetría…',
    smartDone: 'Composición inteligente creada con variedad visual, recorrido cromático y orientación radial.',
    smartFailed: 'No se pudo completar el análisis. Prueba una composición aleatoria.', selectionCleared: 'Selección cancelada.',
    occupiedCell: '{name}, fila {row}, columna {column}', emptyCell: 'Hueco vacío, fila {row}, columna {column}',
    rotate: 'Girar 90°', remove: 'Quitar', language: 'Idioma', gridFull: 'No hay ningún hueco vacío en el mosaico.',
    filterColor: 'Filtrar por color dominante', colorAll: 'Todos los colores', colorRed: 'Rojo', colorOrange: 'Naranja',
    colorYellow: 'Amarillo', colorGreen: 'Verde', colorBlue: 'Azul', colorPurple: 'Morado', colorNeutral: 'Neutro',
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

function initialState() {
  const fallback = { rows: 5, columns: 5, cells: Array.from({ length: 25 }, emptyCell) }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '') as { rows: number; columns: number; cells: Cell[] }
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
    return { rows: saved.rows, columns: saved.columns, cells }
  } catch { return fallback }
}

const saved = initialState()
const rows = ref(saved.rows)
const columns = ref(saved.columns)
const cells = ref<Cell[]>(saved.cells)
const search = ref('')
const stockFilter = ref<'available' | 'all' | 'unavailable'>('available')
const colorFilter = ref<ColorFilter>('all')
const selectedTileId = ref<string | null>(inventory.find((tile) => tile.good > 0)?.id ?? null)
const brushTileId = ref<string | null>(null)
const selectedCell = ref<number | null>(null)
const dragSource = ref<{ type: 'inventory'; tileId: string } | { type: 'grid'; index: number } | null>(null)
const rotatingCells = ref(new Set<number>())
const rotationTimers = new Map<number, number>()
const isAnalysing = ref(false)
const analysisProgress = ref({ done: 0, total: 0 })
const features = ref<Record<string, ImageFeatures>>({})
const smartVariation = ref(0)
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

function dominantColor(feature: ImageFeatures | undefined): ColorFilter | null {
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
  option.value === 'all' || inventory.some((tile) => dominantColor(features.value[tile.id]) === option.value),
))

function remaining(tile: Tile) { return Math.max(0, tile.good - (usedCounts.value.get(tile.id) ?? 0)) }
function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase() }

const filteredInventory = computed(() => {
  const query = normalize(search.value.trim())
  return inventory.filter((tile) => {
    const matchesSearch = !query || normalize(`${tile.name} ${tile.boxes.join(' ')}`).includes(query)
    const matchesStock = stockFilter.value === 'all' || (stockFilter.value === 'available' && tile.good > 0) || (stockFilter.value === 'unavailable' && tile.good === 0)
    const matchesColor = colorFilter.value === 'all' || dominantColor(features.value[tile.id]) === colorFilter.value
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
watch([rows, columns, cells], () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows: rows.value, columns: columns.value, cells: cells.value })), { deep: true })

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
      const target = cells.value[index]
      cells.value[index] = cells.value[sourceIndex]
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

function clearMosaic() { cells.value = Array.from({ length: rows.value * columns.value }, emptyCell); selectedCell.value = null; setNotice('cleared') }

function randomArrangement() {
  const pool: string[] = []
  for (const tile of inventory) for (let count = 0; count < tile.good; count += 1) pool.push(tile.id)
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1)); [pool[index], pool[target]] = [pool[target], pool[index]]
  }
  cells.value = Array.from({ length: rows.value * columns.value }, (_, index) => ({ tileId: pool[index] ?? null, rotation: Math.floor(Math.random() * 4) * 90 }))
  brushTileId.value = null
  setNotice(pool.length < cells.value.length ? 'randomShortage' : 'randomDone', pool.length < cells.value.length ? { count: pool.length } : undefined)
}

async function smartArrangement() {
  if (isAnalysing.value) return
  isAnalysing.value = true; setNotice('analysingMessage')
  try {
    features.value = await ensureFeatures()
    smartVariation.value += 1
    cells.value = createSmartArrangement(inventory, features.value, rows.value, columns.value, smartVariation.value)
    brushTileId.value = null; setNotice('smartDone')
  } catch { setNotice('smartFailed') }
  finally { isAnalysing.value = false }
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
      <aside class="inventory-panel" @dragover.prevent @drop="dropToInventory">
        <section class="composition-panel">
          <div class="composition-title">
            <p class="section-kicker">{{ t('workspace') }}</p><h2>{{ t('composition') }}</h2>
            <p class="physical-size">{{ footprint }} {{ t('footprint') }} · {{ area }} m²<br>{{ t('tileSize') }} · {{ placed }}/{{ rows * columns }} {{ t('placed') }}</p>
          </div>
          <div class="dimension-controls">
            <label>{{ t('rows') }} <input v-model.number="rows" type="number" :min="MIN_SIZE" :max="MAX_SIZE" /></label><span>×</span>
            <label>{{ t('columns') }} <input v-model.number="columns" type="number" :min="MIN_SIZE" :max="MAX_SIZE" /></label>
          </div>
          <div class="composition-actions">
            <button class="action-button random" @click="randomArrangement">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>{{ t('random') }}
            </button>
            <button class="action-button smart" :disabled="isAnalysing" @click="smartArrangement">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.3 4.2L17 9l-3.7 1.8L12 15l-1.3-4.2L7 9l3.7-1.8L12 3Z"/><path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14ZM5 2l.7 2.3L8 5l-2.3.7L5 8l-.7-2.3L2 5l2.3-.7L5 2Z"/></svg>
              {{ isAnalysing ? `${t('analysing')} ${analysisProgress.done}/${analysisProgress.total}` : t('smart') }}
            </button>
            <button class="action-button clear" :disabled="placed === 0" @click="clearMosaic">{{ t('clear') }}</button>
          </div>
          <p class="sr-only" aria-live="polite">{{ noticeText }}</p>
        </section>

        <section class="inventory-section">
          <div class="panel-heading"><h2>{{ t('inventory') }}</h2><span class="result-count">{{ filteredInventory.length }}</span></div>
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
          <div class="inventory-list">
            <article v-for="tile in filteredInventory" :key="tile.id" class="inventory-card" :class="{ selected: selectedTileId === tile.id, depleted: remaining(tile) === 0, brushing: brushTileId === tile.id }" :draggable="remaining(tile) > 0" tabindex="0" @dragstart="startInventoryDrag($event, tile)" @click="selectInventory(tile)" @dblclick.stop.prevent="quickPlace(tile)" @keydown.enter="selectInventory(tile)">
              <div class="tile-thumb"><img v-if="tileImage(tile)" :src="tileImage(tile)!" :alt="tile.name" loading="lazy" draggable="false" /><span v-else>{{ tile.name.charAt(0) }}</span><b v-if="brushTileId === tile.id" class="brush-dot" :title="t('selectedToPlace')"></b></div>
              <div class="card-copy">
                <div class="card-title"><h3>{{ tile.name }}</h3><span>{{ remaining(tile) }}/{{ tile.good }}</span></div>
                <p class="box-line"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 8-4 8 4-8 4-8-4Z"/><path d="m4 7 8 4v10l-8-4V7Zm16 0-8 4v10l8-4V7Z"/></svg>{{ tile.boxes.join(' · ') || t('noBox') }}</p>
                <div class="mini-counts"><span class="good">{{ tile.good }} {{ t('goodPlural') }}</span><span class="bad">{{ tile.bad }} {{ t('badPlural') }}</span></div>
              </div>
            </article>
            <p v-if="!filteredInventory.length" class="empty-list">{{ t('noResults') }}</p>
          </div>
        </section>
      </aside>

      <section class="detail-panel">
        <div class="mosaic-stage">
          <div class="mosaic-frame" :style="{ '--columns': columns, '--rows': rows, '--aspect': `${columns} / ${rows}`, '--grid-max-width': `${78 * columns / rows}vh` }">
            <div class="measure measure-top"><span>{{ columns * 20 }} cm</span></div>
            <div class="measure measure-side"><span>{{ rows * 20 }} cm</span></div>
            <div class="mosaic-grid" @dragend="dragSource = null">
              <button v-for="(cell, index) in cells" :key="index" class="mosaic-cell" :class="{ occupied: cell.tileId, selected: selectedCell === index, rotating: rotatingCells.has(index) }" :draggable="Boolean(cell.tileId)" :aria-label="cellLabel(cell, index)" @click="cellClicked(index)" @dragstart="startCellDrag($event, index)" @dragover.prevent @drop.prevent="dropOnCell(index)">
                <img v-if="cell.tileId && imageForCell(cell)" :src="imageForCell(cell)!" :alt="tileById.get(cell.tileId)?.name" :style="{ transform: `rotate(${cell.rotation}deg)` }" draggable="false" />
                <span v-else class="cell-number">{{ index + 1 }}</span>
                <span v-if="cell.tileId" class="cell-tools" @dblclick.stop.prevent><i :title="t('rotate')" @click.stop="rotateCell(index)">↻</i><i :title="t('remove')" @click.stop="clearCell(index)">×</i></span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
