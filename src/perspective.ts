export const views = ['flat', 'floor', 'isometric', 'interactive'] as const
export type View = typeof views[number]
export const initialAngle = { tilt: 44, rotation: -24 }

export function readView(search: string) {
  const params = new URLSearchParams(search)
  const name = params.get('view') as View
  const view = views.includes(name) ? name : 'flat'
  const read = (key: keyof typeof initialAngle, min: number, max: number) => {
    const value = Number(params.get(key) ?? initialAngle[key])
    return Number.isFinite(value) && value >= min && value <= max ? value : initialAngle[key]
  }
  return { view, tilt: read('tilt', 0, 75), rotation: read('rotation', -180, 180) }
}

export function viewPath(path: string, view: View, tilt: number, rotation: number) {
  if (view === 'flat') return path
  const url = new URL(path, 'https://workshop.invalid')
  url.searchParams.set('view', view)
  if (view === 'interactive') {
    if (tilt !== initialAngle.tilt) url.searchParams.set('tilt', String(tilt))
    if (rotation !== initialAngle.rotation) url.searchParams.set('rotation', String(rotation))
  }
  return url.pathname + url.search + url.hash
}

// A sphere around the board bounds every rotation. Its projected diameter
// stays constant, so a drag never changes the scale or the pivot.
const cameraDistance = 2.8 // in board radii
const fit = Math.sqrt(1 - 1 / cameraDistance ** 2)

export function interactiveTransform(tilt: number, rotation: number) {
  return `perspective(${50 * cameraDistance * fit}cqw) rotateX(${tilt}deg) rotateZ(${rotation}deg)`
}

export function projectBoard(width: number, height: number, view: View, tilt: number, rotation: number) {
  if (view === 'flat') return { aspect: width / height, style: undefined }
  if (view === 'interactive') {
    const scale = 100 * fit / Math.hypot(width, height)
    return {
      aspect: 1,
      style: {
        left: `${50 - width * scale / 2}%`, top: `${50 - height * scale / 2}%`,
        width: `${width * scale}%`, height: `${height * scale}%`,
        transform: interactiveTransform(tilt, rotation),
      },
    }
  }

  // Static views fit tightly around their four projected corners.
  const iso = view === 'isometric'
  const pitch = iso ? Math.acos(1 / Math.sqrt(3)) : 53 * Math.PI / 180
  const yaw = iso ? Math.PI / 4 : 0
  const distance = iso ? Infinity : Math.hypot(width, height) * 1.05
  const corners = [-width / 2, width / 2].flatMap(x => [-height / 2, height / 2].map(y => {
    const across = x * Math.cos(yaw) - y * Math.sin(yaw)
    const along = x * Math.sin(yaw) + y * Math.cos(yaw)
    const scale = 1 / (1 - along * Math.sin(pitch) / distance)
    return { x: across * scale, y: along * Math.cos(pitch) * scale }
  }))
  const xs = corners.map(p => p.x), ys = corners.map(p => p.y)
  const left = Math.min(...xs), top = Math.min(...ys)
  const w = Math.max(...xs) - left, h = Math.max(...ys) - top
  const perspective = iso ? '' : `perspective(${100 * distance / w}cqw)`
  return {
    aspect: w / h,
    style: {
      left: `${100 * (-left - width / 2) / w}%`,
      top: `${100 * (-top - height / 2) / h}%`,
      width: `${100 * width / w}%`,
      height: `${100 * height / h}%`,
      transform: `${perspective} rotateX(${pitch}rad) rotateZ(${yaw}rad)`,
    },
  }
}
