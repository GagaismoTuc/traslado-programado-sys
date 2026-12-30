import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import type { LiveCurrentPosition, LiveRoute, LiveStop } from "@traslado/api";
import type { TrailPoint } from "./api";
import { MAP_STYLE_URL } from "./PinPicker";

type MapLibre = typeof import("maplibre-gl");

export function createStopPopupContent(stop: LiveStop): HTMLElement {
  const container = document.createElement("div");
  container.className = "live-map-popup";

  const title = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = stop.passengerName;
  title.appendChild(strong);
  title.appendChild(document.createTextNode(` (${stop.kind === "pickup" ? "Subida" : "Bajada"})`));
  container.appendChild(title);

  const place = document.createElement("div");
  place.textContent = stop.placeName;
  container.appendChild(place);

  const planned = document.createElement("div");
  planned.textContent = `Hora planificada: ${stop.plannedTime}`;
  container.appendChild(planned);

  if (stop.eta) {
    const etaRow = document.createElement("div");
    etaRow.appendChild(document.createTextNode("ETA: "));
    const etaStrong = document.createElement("strong");
    etaStrong.textContent = stop.eta;
    etaRow.appendChild(etaStrong);
    container.appendChild(etaRow);
  }

  const status = document.createElement("div");
  status.textContent = `Estado: ${stop.completed ? stop.status : "Pendiente"}`;
  container.appendChild(status);

  return container;
}

/** Where the 🚐 marker's position comes from and when: "Celular, 08:12" or "Última marca, 08:14". */
export function currentPositionLabel(position: LiveCurrentPosition): string {
  return `${position.source === "posicion" ? "Celular" : "Última marca"}, ${position.phoneTimeHhmi}`;
}

const LIVE_AGE_MS = 60_000;
const STALE_AFTER_MS = 120_000;
export const STALE_MARKER_COLOR = "#6c757d";

/**
 * Age of a Recorrido's latest Posición against the browser clock: "en vivo" up to 60 s, "hace N s" up to 2 min,
 * then a Posición desactualizada. A phone time in the future counts as age 0. A position from a Marca, or a
 * closed Recorrido, has no Seguimiento age (null).
 */
export function positionAge(
  position: LiveCurrentPosition,
  routeStatus: string,
  nowMs = Date.now(),
  refreshFailed = false,
): { label: string; stale: boolean } | null {
  if (position.source !== "posicion" || routeStatus === "cerrado") return null;
  const ageMs = Math.max(0, nowMs - Date.parse(position.phoneTime));
  // With no successful polls, a relative age could stay frozen indefinitely.
  if (refreshFailed && ageMs <= STALE_AFTER_MS) return { label: "Sin actualizar", stale: true };
  if (ageMs <= LIVE_AGE_MS) return { label: "en vivo", stale: false };
  if (ageMs <= STALE_AFTER_MS) return { label: `hace ${Math.floor(ageMs / 1000)} s`, stale: false };
  return { label: `sin posición desde ${position.phoneTimeHhmi}`, stale: true };
}

/** Popup of the 🚐 marker: the Vehículo and Chofer, the origin of its position and its time. */
export function createMarcaPopupContent(
  vehiclePlate: string,
  driverName: string,
  origin: string,
  phoneTimeHhmi: string,
): HTMLElement {
  const container = document.createElement("div");
  container.className = "live-marca-popup";

  const title = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = `${vehiclePlate} (${driverName})`;
  title.appendChild(strong);
  container.appendChild(title);

  const marcaRow = document.createElement("div");
  marcaRow.appendChild(document.createTextNode("Posición: "));
  const marcaStrong = document.createElement("strong");
  marcaStrong.textContent = origin;
  marcaRow.appendChild(marcaStrong);
  container.appendChild(marcaRow);

  const timeRow = document.createElement("div");
  timeRow.textContent = `Hora: ${phoneTimeHhmi}`;
  container.appendChild(timeRow);

  return container;
}

// San Miguel de Tucumán default center
const DEFAULT_CENTER: [number, number] = [-65.2036, -26.8241];

/** The Rastro loaded for one Recorrido. */
export type RouteTrail = { routeId: number; points: TrailPoint[] };

export type LiveMapProps = {
  routes: LiveRoute[];
  selectedRouteId: number | null;
  refreshFailed?: boolean;
  trail?: RouteTrail | null;
  day: string;
  followedRouteId?: number | null;
  /** While following, where the map centers on every refresh; null leaves the map where it is. */
  followCenter?: [number, number] | null;
  highlightedStopId?: number | null;
  /** The Oficina moved the map by hand (drag, zoom, rotate or pitch). */
  onManualMove?: () => void;
};

/** What the Oficina follows: a Recorrido, or a Pasajero through its Recorrido. */
export type FollowRequest = { kind: "route"; routeId: number } | { kind: "passenger"; passengerId: number };

export type FollowTarget = {
  center: [number, number] | null;
  routeId: number | null;
  highlightStopId: number | null;
  label: string;
};

const routeCenter = (route: LiveRoute): [number, number] | null =>
  route.currentPosition ? [route.currentPosition.longitude, route.currentPosition.latitude] : null;

/**
 * Recomputed from fresh live data on every refresh. A Pasajero's state comes from its Traslado's stops: a stop
 * ausente → Ausente; a dropoff entregado → Entregado; a pickup subio → Subió; else planificado. The Traslado used
 * is the first not terminado (Entregado or Ausente) by target time, or the last one when all are terminado.
 * Null when the followed Recorrido or Pasajero is not in the data.
 */
export function followTarget(routes: LiveRoute[], follow: FollowRequest | null): FollowTarget | null {
  if (!follow) return null;
  if (follow.kind === "route") {
    const route = routes.find((candidate) => candidate.id === follow.routeId);
    if (!route) return null;
    const center = routeCenter(route);
    return { center, routeId: route.id, highlightStopId: null, label: center ? `Siguiendo al Recorrido #${route.id}` : "Sin posición todavía" };
  }

  const transfers = new Map<number, { route: LiveRoute; stop: LiveStop }[]>();
  for (const route of routes) {
    for (const stop of route.stops) {
      if (stop.passengerId !== follow.passengerId) continue;
      transfers.set(stop.transferId, [...(transfers.get(stop.transferId) ?? []), { route, stop }]);
    }
  }
  if (transfers.size === 0) return null;

  const states = [...transfers.entries()]
    .sort(([idA, a], [idB, b]) => a[0].stop.targetTime.localeCompare(b[0].stop.targetTime) || idA - idB)
    .map(([, stops]): FollowTarget => {
      if (stops.some(({ stop }) => stop.status === "ausente")) {
        return { center: null, routeId: null, highlightStopId: null, label: "Ausente" };
      }
      const dropoff = stops.find(({ stop }) => stop.kind === "dropoff" && (stop.delivered || stop.status === "entregado"));
      if (dropoff) {
        const delivered = dropoff.stop.delivered;
        const located = delivered && delivered.latitude !== null && delivered.longitude !== null;
        return {
          center: located ? [delivered.longitude!, delivered.latitude!] : null,
          routeId: null,
          highlightStopId: null,
          label: delivered ? `Entregado a las ${delivered.phoneTimeHhmi}` : "Entregado",
        };
      }
      const boarded = stops.find(({ stop }) => stop.kind === "pickup" && stop.status === "subio");
      if (boarded) {
        const { route } = boarded;
        return { center: routeCenter(route), routeId: route.id, highlightStopId: null, label: `A bordo del Recorrido #${route.id} (Chofer ${route.driver.name})` };
      }
      const { route, stop } = stops.find((entry) => entry.stop.kind === "pickup") ?? stops[0];
      return {
        center: routeCenter(route),
        routeId: route.id,
        highlightStopId: stop.kind === "pickup" ? stop.id : null,
        label: `Lo busca el Recorrido #${route.id}, ${stop.plannedTime} planificada`,
      };
    });
  return states.find((state) => state.routeId !== null) ?? states[states.length - 1];
}

export type DayPassenger = { id: number; name: string };

/** The Pasajeros with a stop that day, once each, by name. */
export function dayPassengers(routes: LiveRoute[]): DayPassenger[] {
  const byId = new Map<number, DayPassenger>();
  for (const route of routes) {
    for (const stop of route.stops) byId.set(stop.passengerId, { id: stop.passengerId, name: stop.passengerName });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

const foldName = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Matches by name ignoring case and accents ("jose" finds "José"); an empty query matches nobody. */
export function filterPassengers(passengers: DayPassenger[], query: string): DayPassenger[] {
  const folded = foldName(query);
  if (!folded) return [];
  return passengers.filter((passenger) => foldName(passenger.name).includes(folded));
}

export type FollowMapLike = {
  easeTo(options: { center: [number, number] }): unknown;
  on(type: string, listener: (event: any) => void): unknown;
  off(type: string, listener: (event: any) => void): unknown;
};

/** Centers the map on the followed target; without a position the map does not move. */
export function applyFollowCenter(map: Pick<FollowMapLike, "easeTo">, center: [number, number] | null) {
  if (center) map.easeTo({ center });
}

const MANUAL_MOVE_EVENTS = ["dragstart", "zoomstart", "rotatestart", "pitchstart"];

/** Calls onStop when the Oficina moves the map by hand; a programmatic move (easeTo) has no originalEvent. */
export function bindManualMoveStop(map: Pick<FollowMapLike, "on" | "off">, onStop: () => void) {
  const listener = (event: { originalEvent?: unknown } | undefined) => {
    if (event?.originalEvent) onStop();
  };
  for (const type of MANUAL_MOVE_EVENTS) map.on(type, listener);
  return () => {
    for (const type of MANUAL_MOVE_EVENTS) map.off(type, listener);
  };
}

export type MapInstanceLike = {
  getLayer(id: string): any;
  removeLayer(id: string): void;
  moveLayer(id: string): void;
  getSource(id: string): any;
  removeSource(id: string): void;
  addSource(id: string, source: any): void;
  addLayer(layer: any): void;
  setPaintProperty(layerId: string, name: string, value: any): void;
};

export type MarkerLike = {
  remove(): void;
  setLngLat(lngLat: [number, number]): any;
  setPopup(popup: any): any;
  addTo(map: any): any;
};

export function updateMapRoutes(
  map: MapInstanceLike,
  library: { Marker: new (options?: { element?: HTMLElement }) => MarkerLike; Popup: any },
  routes: LiveRoute[],
  selectedRouteId: number | null,
  markersRef: { current: MarkerLike[] },
  renderedRouteIdsRef: { current: Set<number> },
  nowMs = Date.now(),
  highlightedStopId: number | null = null,
  refreshFailed = false,
  followedRouteId: number | null = null,
) {
  // Remove layers and sources for routes no longer present (Regla 3)
  const currentRouteIds = new Set(routes.map((r) => r.id));
  for (const oldId of renderedRouteIdsRef.current) {
    if (!currentRouteIds.has(oldId)) {
      const layerId = `route-layer-${oldId}`;
      const sourceId = `route-line-${oldId}`;
      if (map.getLayer(layerId)) {
        map.removeLayer(layerId);
      }
      if (map.getSource(sourceId)) {
        map.removeSource(sourceId);
      }
    }
  }
  renderedRouteIdsRef.current = currentRouteIds;

  // Clear old markers
  markersRef.current.forEach((m) => m.remove());
  markersRef.current = [];

  for (const route of routes) {
    // 1. Route line geometry
    const sourceId = `route-line-${route.id}`;
    const layerId = `route-layer-${route.id}`;

    if (route.geometry.length >= 2) {
      const opacity = selectedRouteId === null ? 0.85 : selectedRouteId === route.id ? 1 : 0.65;
      const geojson = {
        type: "Feature" as const,
        properties: { routeId: route.id },
        geometry: {
          type: "LineString" as const,
          coordinates: route.geometry,
        },
      };

      const existingSource = map.getSource(sourceId) as any;
      if (existingSource && typeof existingSource.setData === "function") {
        existingSource.setData(geojson);
        if (map.getLayer(layerId)) {
          map.setPaintProperty(layerId, "line-width", selectedRouteId === route.id ? 6 : 4);
          map.setPaintProperty(layerId, "line-opacity", opacity);
          map.setPaintProperty(layerId, "line-color", route.color);
        }
      } else if (!map.getSource(sourceId)) {
        map.addSource(sourceId, {
          type: "geojson",
          data: geojson,
        });
        map.addLayer({
          id: layerId,
          type: "line",
          source: sourceId,
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": route.color,
            "line-width": selectedRouteId === route.id ? 6 : 4,
            "line-opacity": opacity,
            "line-dasharray": [2, 2],
          },
        });
      }
    } else {
      if (map.getLayer(layerId)) {
        map.removeLayer(layerId);
      }
      if (map.getSource(sourceId)) {
        map.removeSource(sourceId);
      }
    }

    // 2. Stop markers
    for (const stop of route.stops) {
      const popupContent = createStopPopupContent(stop);

      // The followed Pasajero's pickup stop is bigger and outlined so it stands out (issue #140).
      const highlighted = stop.id === highlightedStopId;
      const markerEl = document.createElement("div");
      markerEl.className = highlighted ? "live-stop-marker live-stop-marker-highlighted" : "live-stop-marker";
      markerEl.style.width = highlighted ? "28px" : "18px";
      markerEl.style.height = highlighted ? "28px" : "18px";
      markerEl.style.borderRadius = "50%";
      markerEl.style.backgroundColor = route.color;
      markerEl.style.border = highlighted ? "4px solid #212529" : "2px solid #ffffff";
      markerEl.style.boxShadow = "0 1px 3px rgba(0,0,0,0.3)";
      markerEl.role = "button";
      markerEl.tabIndex = 0;
      markerEl.title = `${stop.position}. ${stop.passengerName}`;
      markerEl.ariaLabel = `Recorrido #${route.id}, ${markerEl.title}, ${stop.placeName}`;

      const marker = new library.Marker({ element: markerEl })
        .setLngLat([stop.longitude, stop.latitude])
        .setPopup(new library.Popup({ offset: 12 }).setDOMContent(popupContent))
        .addTo(map);

      markersRef.current.push(marker);
    }

    // 3. Vehicle marker at the current position: the latest Posición or located Marca; none without one (never invented)
    const position = route.currentPosition;
    if (position) {
      const marcaPopup = createMarcaPopupContent(
        route.vehicle.plate,
        route.driver.name,
        position.source === "posicion" ? "Celular" : "Última marca",
        position.phoneTimeHhmi,
      );

      const vehicleEl = document.createElement("div");
      vehicleEl.className = route.id === followedRouteId ? "live-vehicle-marker live-vehicle-followed" : "live-vehicle-marker";
      const age = positionAge(position, route.status, nowMs, refreshFailed);
      vehicleEl.style.backgroundColor = age?.stale ? STALE_MARKER_COLOR : route.color;
      vehicleEl.role = "button";
      vehicleEl.tabIndex = 0;
      vehicleEl.textContent = `#${route.id}`;
      vehicleEl.title = `Vehículo ${route.vehicle.plate} - ${currentPositionLabel(position)}${age ? ` (${age.label})` : ""}`;
      vehicleEl.ariaLabel = `Recorrido #${route.id}, ${vehicleEl.title}`;

      const marker = new library.Marker({ element: vehicleEl })
        .setLngLat([position.longitude, position.latitude])
        .setPopup(new library.Popup({ offset: 16 }).setDOMContent(marcaPopup))
        .addTo(map);

      markersRef.current.push(marker);
    }
  }
}

export function updateMapTrail(
  map: MapInstanceLike,
  routes: LiveRoute[],
  trail: RouteTrail | null,
  renderedTrailRef: { current: number | null },
) {
  const route = trail ? routes.find((candidate) => candidate.id === trail.routeId) : undefined;
  const drawId = trail && route && trail.points.length > 0 ? trail.routeId : null;

  if (renderedTrailRef.current !== null && renderedTrailRef.current !== drawId) {
    const oldId = renderedTrailRef.current;
    if (map.getLayer(`route-trail-layer-${oldId}`)) map.removeLayer(`route-trail-layer-${oldId}`);
    if (map.getSource(`route-trail-${oldId}`)) map.removeSource(`route-trail-${oldId}`);
  }
  renderedTrailRef.current = drawId;
  if (drawId === null || !trail || !route) return;

  const sourceId = `route-trail-${drawId}`;
  const layerId = `route-trail-layer-${drawId}`;
  const geojson = {
    type: "Feature" as const,
    properties: { routeId: drawId },
    geometry: { type: "MultiPoint" as const, coordinates: trail.points.map((point) => [point.lng, point.lat]) },
  };
  const existingSource = map.getSource(sourceId) as any;
  if (existingSource && typeof existingSource.setData === "function") {
    existingSource.setData(geojson);
    if (map.getLayer(layerId)) {
      map.setPaintProperty(layerId, "circle-color", route.color);
      map.moveLayer(layerId);
    }
    return;
  }
  if (existingSource) return;
  map.addSource(sourceId, { type: "geojson", data: geojson });
  map.addLayer({
    id: layerId,
    type: "circle",
    source: sourceId,
    paint: {
      "circle-color": route.color,
      "circle-radius": 5,
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2,
    },
  });
}

export function LiveMap({
  routes,
  selectedRouteId,
  trail = null,
  day,
  followedRouteId = null,
  followCenter = null,
  highlightedStopId = null,
  refreshFailed = false,
  onManualMove,
}: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ library: MapLibre; map: MapLibreMap } | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const framedDay = useRef<string | null>(null);
  const renderedRouteIdsRef = useRef<Set<number>>(new Set());
  const renderedTrailRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Initialize MapLibre
  useEffect(() => {
    let cancelled = false;
    let instance: MapLibreMap | undefined;

    void Promise.all([
      import("maplibre-gl"),
      import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
      import("maplibre-gl/dist/maplibre-gl.css"),
    ])
      .then(([library, worker]) => {
        if (cancelled || !container.current) return;
        library.setWorkerUrl(worker.default);
        instance = new library.Map({
          container: container.current,
          style: MAP_STYLE_URL,
          center: DEFAULT_CENTER,
          zoom: 12,
          attributionControl: false,
        });

        instance.on("load", () => {
          if (cancelled) return;
          mapRef.current = { library, map: instance! };
          setReady(true);
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      renderedRouteIdsRef.current.clear();
      renderedTrailRef.current = null;
      instance?.remove();
      mapRef.current = null;
    };
  }, []);

  // Update layers and markers when routes or ready changes
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const { library, map } = mapRef.current;
    updateMapRoutes(map, library, routes, selectedRouteId, markersRef, renderedRouteIdsRef, undefined, highlightedStopId, refreshFailed, followedRouteId);

    // Frame the whole day once. Polls and detail selection must not undo a manual pan.
    if (framedDay.current === day || !routes.length) return;
    const bounds = new library.LngLatBounds();
    for (const route of routes) {
      for (const point of route.geometry) bounds.extend(point);
      for (const stop of route.stops) bounds.extend([stop.longitude, stop.latitude]);
      const vehicle = routeCenter(route);
      if (vehicle) bounds.extend(vehicle);
    }
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 56, maxZoom: 16, duration: 0 });
      framedDay.current = day;
    }
  }, [routes, day, ready, selectedRouteId, highlightedStopId, refreshFailed, followedRouteId]);

  // While following, recenter on every refresh of the live data
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    applyFollowCenter(mapRef.current.map, followCenter);
  }, [routes, ready, followCenter?.[0], followCenter?.[1]]);

  const onManualMoveRef = useRef(onManualMove);
  onManualMoveRef.current = onManualMove;
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    return bindManualMoveStop(mapRef.current.map, () => onManualMoveRef.current?.());
  }, [ready]);

  // The Rastro goes on top of the planned lines; only the chosen Recorrido's one is ever on the map
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    updateMapTrail(mapRef.current.map, routes, trail?.routeId === selectedRouteId ? trail : null, renderedTrailRef);
  }, [routes, ready, selectedRouteId, trail]);

  return (
    <div ref={container} className="live-map" data-testid="live-map">
      {!ready && !failed && (
        <div style={{ padding: "16px", color: "#666" }} data-testid="live-map-loading">
          Cargando mapa en vivo...
        </div>
      )}
      {failed && (
        <div style={{ padding: "16px", color: "#666" }} data-testid="live-map-fallback">
          El mapa interactivo no se pudo inicializar en este navegador.
        </div>
      )}
    </div>
  );
}
