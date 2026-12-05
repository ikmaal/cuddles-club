import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from '../../lib/geoguessrMath'
import {
  clampToSingaporeBounds,
  isInsideSingaporeBounds,
  SINGAPORE_BOUNDS,
  SINGAPORE_POLYGON,
} from '../../lib/singaporeGeoguess'

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const SINGAPORE_MAP_BOUNDS = L.latLngBounds(
  [SINGAPORE_BOUNDS.south, SINGAPORE_BOUNDS.west],
  [SINGAPORE_BOUNDS.north, SINGAPORE_BOUNDS.east],
)

const SINGAPORE_POLYGON_LATLNGS = SINGAPORE_POLYGON.map((p) => [p.lat, p.lng] as L.LatLngTuple)

const SINGAPORE_POLYGON_BOUNDS = L.latLngBounds(SINGAPORE_POLYGON_LATLNGS)

const MAP_FRAME_PADDING: L.PointExpression = [10, 10]

type StoredMapView = { lat: number; lng: number; zoom: number }

function readMapView(map: L.Map): StoredMapView {
  const center = map.getCenter()
  return { lat: center.lat, lng: center.lng, zoom: map.getZoom() }
}

function isMapAlive(map: L.Map): boolean {
  try {
    return map.getContainer().isConnected
  } catch {
    return false
  }
}

function addBaseTileLayer(map: L.Map): L.TileLayer {
  const cartoKey = (import.meta.env.VITE_CARTO_API_KEY as string | undefined)?.trim()
  const voyagerUrl = cartoKey
    ? `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'

  return L.tileLayer(voyagerUrl, {
    attribution: `${OSM_ATTRIBUTION}, &copy; <a href="https://carto.com/attributions">CARTO</a>`,
    subdomains: 'abcd',
    maxZoom: 18,
    minZoom: 1,
  }).addTo(map)
}

const PIN_STYLE = {
  guess: { fill: '#e74c3c', stroke: '#ffffff' },
  rival: { fill: '#3498db', stroke: '#ffffff' },
  answer: { fill: '#27ae60', stroke: '#ffffff' },
} as const

/** Pixel-fixed circles — center stays on the exact lat/lng when zooming. */
function addGuessPoint(
  overlay: L.LayerGroup,
  coords: LatLng,
  kind: keyof typeof PIN_STYLE,
): L.CircleMarker {
  const { fill, stroke } = PIN_STYLE[kind]
  const marker = L.circleMarker([coords.lat, coords.lng], {
    radius: 10,
    fillColor: fill,
    color: stroke,
    weight: 3,
    opacity: 1,
    fillOpacity: 1,
    interactive: false,
  })
  marker.addTo(overlay)
  return marker
}

function frameSingaporeOnly(map: L.Map, animate = false): number {
  map.fitBounds(SINGAPORE_POLYGON_BOUNDS, {
    padding: MAP_FRAME_PADDING,
    animate,
    maxZoom: 15,
  })
  const zoom = map.getZoom()
  map.setMinZoom(zoom)
  map.setMaxBounds(SINGAPORE_MAP_BOUNDS)
  return zoom
}

interface GuessMapProps {
  mode: 'pick' | 'reveal'
  guess: LatLng | null
  answer: LatLng | null
  rivalGuess?: LatLng | null
  onPick?: (coords: LatLng) => void
}

export type GuessMapHandle = {
  resetPosition: () => void
}

export const GuessMap = forwardRef<GuessMapHandle, GuessMapProps>(function GuessMap(
  { mode, guess, answer, rivalGuess, onPick },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const overlayRef = useRef<L.LayerGroup | null>(null)
  const minFrameZoomRef = useRef(11)
  /** Opening center + zoom — captured once when the map first frames; never overwritten until unmount. */
  const openingViewRef = useRef<StoredMapView | null>(null)
  const onPickRef = useRef(onPick)
  const modeRef = useRef(mode)
  const guessRef = useRef(guess)
  const answerRef = useRef(answer)
  onPickRef.current = onPick
  modeRef.current = mode
  guessRef.current = guess
  answerRef.current = answer

  const refreshSize = useCallback(() => {
    mapRef.current?.invalidateSize({ animate: false })
  }, [])

  const refitSingaporeFrame = useCallback((animate = false) => {
    const map = mapRef.current
    if (!map || !isMapAlive(map)) return
    minFrameZoomRef.current = frameSingaporeOnly(map, animate)
  }, [])

  const lockOpeningView = useCallback((map: L.Map) => {
    if (!isMapAlive(map) || openingViewRef.current) return
    openingViewRef.current = readMapView(map)
  }, [])

  const resetToOriginalView = useCallback(() => {
    const map = mapRef.current
    const opening = openingViewRef.current
    if (!map || !isMapAlive(map)) return
    if (opening) {
      map.stop()
      map.setView(L.latLng(opening.lat, opening.lng), opening.zoom, { animate: true })
      return
    }
    refitSingaporeFrame(true)
    lockOpeningView(map)
  }, [refitSingaporeFrame, lockOpeningView])

  useImperativeHandle(
    ref,
    () => ({
      resetPosition: resetToOriginalView,
    }),
    [resetToOriginalView],
  )

  useEffect(() => {
    const host = hostRef.current
    if (!host || mapRef.current) return

    const map = L.map(host, {
      zoomControl: false,
      attributionControl: true,
      maxBounds: SINGAPORE_MAP_BOUNDS,
      maxBoundsViscosity: 1,
      markerZoomAnimation: false,
      zoomAnimation: true,
    })

    addBaseTileLayer(map)
    overlayRef.current = L.layerGroup().addTo(map)

    minFrameZoomRef.current = frameSingaporeOnly(map)

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (modeRef.current !== 'pick' || !onPickRef.current) return
      const picked = event.latlng
      if (!isInsideSingaporeBounds(picked)) return
      const snapped = clampToSingaporeBounds(picked)
      onPickRef.current({
        lat: snapped.lat,
        lng: snapped.lng,
      })
    })

    mapRef.current = map

    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(() => {
        if (!mapRef.current || !isMapAlive(mapRef.current)) return
        refreshSize()
        if (!guessRef.current && !answerRef.current) {
          refitSingaporeFrame()
        }
      })
    })
    const resizeTarget = wrapRef.current ?? host
    observer.observe(resizeTarget)

    const snapshotOpeningView = () => {
      if (!mapRef.current || !isMapAlive(mapRef.current) || openingViewRef.current) return
      refreshSize()
      refitSingaporeFrame()
      lockOpeningView(mapRef.current)
    }

    let openingTimer = 0
    map.whenReady(() => {
      // Guess sheet flex layout settles shortly after mount — snapshot then, once.
      openingTimer = window.setTimeout(snapshotOpeningView, 120)
    })
    requestAnimationFrame(refreshSize)

    return () => {
      window.clearTimeout(openingTimer)
      observer.disconnect()
      map.remove()
      mapRef.current = null
      overlayRef.current = null
      openingViewRef.current = null
    }
    // Map is created once per GuessMap mount — mode/guess use refs inside handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const overlay = overlayRef.current
    if (!map || !overlay || !isMapAlive(map)) return

    overlay.clearLayers()

    if (rivalGuess) {
      addGuessPoint(overlay, rivalGuess, 'rival')
    }

    if (guess) {
      const guessMarker = addGuessPoint(overlay, guess, 'guess')
      guessMarker.bringToFront()
    }

    if (answer) {
      const answerMarker = addGuessPoint(overlay, answer, 'answer')
      answerMarker.bringToFront()
    }

    const minZoom = minFrameZoomRef.current

    if (guess && answer) {
      L.polyline(
        [
          [guess.lat, guess.lng],
          [answer.lat, answer.lng],
        ],
        {
          color: '#f4d03f',
          weight: 3,
          opacity: 0.9,
          dashArray: '6 8',
        },
      ).addTo(overlay)

      const boundsPoints: L.LatLngTuple[] = [
        [guess.lat, guess.lng],
        [answer.lat, answer.lng],
      ]
      if (rivalGuess) boundsPoints.push([rivalGuess.lat, rivalGuess.lng])
      const bounds = L.latLngBounds(boundsPoints)
      map.fitBounds(bounds.pad(0.25), { animate: true, maxZoom: 15 })
      if (map.getZoom() < minZoom) {
        map.setZoom(minZoom)
        map.panTo(bounds.getCenter(), { animate: true })
      }
    } else if (!guess && !answer && !rivalGuess && !openingViewRef.current) {
      refitSingaporeFrame()
    }
  }, [guess, answer, rivalGuess, refitSingaporeFrame])

  return (
    <div ref={wrapRef} className="sg-guess__map-wrap">
      <div ref={hostRef} className="sg-guess__map-host" role="application" aria-label="Singapore guess map" />
    </div>
  )
})