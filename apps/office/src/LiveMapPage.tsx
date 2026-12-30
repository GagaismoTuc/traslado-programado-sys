import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveDailyPlan, LiveRoute } from "@traslado/api";
import { fetchRouteTrail, redirectUnauthorized, send, type TrailPoint } from "./api";
import {
  currentPositionLabel,
  dayPassengers,
  filterPassengers,
  followTarget,
  LiveMap,
  positionAge,
  type DayPassenger,
  type FollowRequest,
  type RouteTrail,
} from "./LiveMap";
import { OfficeNav } from "./OfficeNav";
import "./LiveMapPage.css";

const PLAN_TIME_ZONE = "America/Argentina/Tucuman";

export function todayInPlanZone(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PLAN_TIME_ZONE }).format(now);
}

/** How often the map refreshes the live data and the chosen Recorrido's Rastro. */
export const LIVE_REFRESH_MS = 15_000;

/**
 * Loads a Recorrido's Rastro now and on every map refresh. The returned stop ends the refresh and drops any
 * answer still in flight, so a late Rastro of a previous selection is never drawn.
 */
export function startTrailRefresh(
  routeId: number,
  fetchTrail: (routeId: number) => Promise<TrailPoint[] | null>,
  onTrail: (trail: RouteTrail) => void,
  intervalMs = LIVE_REFRESH_MS,
) {
  let stopped = false;
  const load = () => {
    void fetchTrail(routeId).then((points) => {
      if (!stopped && points) onTrail({ routeId, points });
    });
  };
  load();
  const handle = setInterval(load, intervalMs);
  return () => {
    stopped = true;
    clearInterval(handle);
  };
}

const TAP_BUTTON = { minHeight: "44px", padding: "8px 14px", fontSize: "15px", cursor: "pointer" } as const;

/** Search of the day's Pasajeros by name; each match is a button that follows it. */
export function PassengerSearch({
  passengers,
  query,
  onQuery,
  onChoose,
}: {
  passengers: DayPassenger[];
  query: string;
  onQuery: (query: string) => void;
  onChoose: (passenger: DayPassenger) => void;
}) {
  const matches = filterPassengers(passengers, query);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="live-search">
      <label>
        Buscar Pasajero
        <input
          ref={input}
          type="search"
          name="passenger-search"
          placeholder="Nombre"
          autoComplete="off"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
      </label>
      {query.trim() !== "" && (
        matches.length === 0
          ? <p role="status">Ningún Pasajero del día coincide</p>
          : (
            <ul>
              {matches.map((passenger) => (
                <li key={passenger.id}>
                  <button
                    type="button"
                    data-testid={`passenger-${passenger.id}`}
                    onClick={() => {
                      onChoose(passenger);
                      onQuery("");
                      input.current?.focus();
                    }}
                    style={TAP_BUTTON}
                  >{passenger.name}</button>
                </li>
              ))}
            </ul>
          )
      )}
    </div>
  );
}

function RouteCard({ route, selected, refreshFailed, onSelect, onFollow }: {
  route: LiveRoute;
  selected: boolean;
  refreshFailed: boolean;
  onSelect: () => void;
  onFollow: () => void;
}) {
  const { id, currentPosition, lastMarca, nextStop, status } = route;
  const age = currentPosition && positionAge(currentPosition, status, Date.now(), refreshFailed);
  const hasEstimate = lastMarca || currentPosition;
  return (
    <li className={selected ? "route-card selected" : "route-card"} data-testid={`route-card-${id}`}>
      <div className="live-row">
        <button
          type="button"
          className="route-pick"
          data-testid={`select-route-${id}`}
          aria-pressed={selected}
          onClick={onSelect}
        >
          <span style={{ backgroundColor: route.color }} aria-hidden="true" />
          Recorrido #{id}
        </button>
        <span>{status[0]?.toUpperCase()}{status.slice(1).replaceAll("_", " ")}</span>
        <button
          type="button"
          data-testid={`follow-route-${id}`}
          aria-label={`Seguir al Recorrido #${id}`}
          style={TAP_BUTTON}
          onClick={onFollow}
        >Seguir</button>
      </div>

      <div className="live-row">
        <span>Vehículo: <strong data-testid={`route-vehicle-${id}`}>{route.vehicle.plate}</strong></span>
        <span>Chofer: <span data-testid={`route-driver-${id}`}>{route.driver.name}</span></span>
      </div>
      <div className="route-position">
        {currentPosition ? (
          <>
            <span>Posición: <span data-testid={`route-position-${id}`}>{currentPositionLabel(currentPosition)}</span></span>
            {age && (
              <span className={age.stale ? "stale" : "recent"} data-testid={`route-age-${id}`}>{age.label}</span>
            )}
          </>
        ) : <strong>Sin posición todavía</strong>}
      </div>
      <div className="live-row">
        <span className="route-next">
          Próxima parada: <strong data-testid={`route-next-stop-${id}`}>
            {nextStop
              ? `${nextStop.passengerName} (${nextStop.kind === "pickup" ? "Subida" : "Bajada"}) - ${nextStop.placeName}`
              : "Sin paradas pendientes"}
          </strong>
        </span>
        <span className="route-time">
          <strong>{hasEstimate ? "ETA:" : "Hora planificada:"}</strong>{" "}
          <span data-testid={`route-eta-${id}`}>
            {!nextStop ? "-" : hasEstimate ? nextStop.eta ?? "No disponible" : nextStop.plannedTime}
          </span>
        </span>
      </div>

      <div className="live-row">
        <span className="route-next">
          Pasajeros a bordo: <span data-testid={`route-boarded-${id}`}>{route.childrenOnBoard}</span>
          {route.passengersOnBoard.length > 0 && (
            <> · <span data-testid={`route-boarded-names-${id}`}>
              {route.passengersOnBoard.map((passenger) => passenger.name).join(", ")}
            </span></>
          )}
        </span>
        <details>
          <summary>Paradas ({route.stops.length})</summary>
          {lastMarca && <p>Última marca: {lastMarca.kind} a las {lastMarca.phoneTimeHhmi}</p>}
          <ol>
            {route.stops.map((stop) => (
              <li key={stop.id}>
                <strong>{stop.passengerName}</strong> ({stop.kind === "pickup" ? "Subida" : "Bajada"}): {stop.placeName}
                <div>
                  Planificada: {stop.plannedTime}
                  {stop.eta && <> | ETA: <strong>{stop.eta}</strong></>}
                  {stop.eta === null && hasEstimate && !stop.completed && <> | ETA: <em>no disponible</em></>}
                  {" "}| Estado: {stop.completed ? stop.status : "Pendiente"}
                </div>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </li>
  );
}

export function LiveMapPage({ initialData, initialFollow = null }: { initialData?: LiveDailyPlan; initialFollow?: FollowRequest | null } = {}) {
  const [date, setDate] = useState(todayInPlanZone);
  const [data, setData] = useState<LiveDailyPlan | null>(initialData ?? null);
  const [loading, setLoading] = useState(initialData ? false : true);
  const [error, setError] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);
  const [trail, setTrail] = useState<RouteTrail | null>(null);
  const [follow, setFollow] = useState<FollowRequest | null>(initialFollow);
  const [passengerQuery, setPassengerQuery] = useState("");
  const routes = data?.routes ?? [];
  // Recomputed on every live refresh, so the map follows the fresh position (issue #140)
  const target = useMemo(() => followTarget(routes, follow), [data, follow]);
  const passengers = useMemo(() => dayPassengers(routes), [data]);

  useEffect(() => {
    setTrail(null);
    if (selectedRouteId === null) return;
    return startTrailRefresh(selectedRouteId, fetchRouteTrail, setTrail);
  }, [selectedRouteId, date]);

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;

    async function load() {
      try {
        const response = await send(`/daily-plans/${date}/live`, "GET");
        if (await redirectUnauthorized(response)) return;
        if (cancelled) return;
        if (response.status === 404) {
          setData(null);
          setError("No hay plan diario para esta fecha");
          return;
        }
        if (!response.ok) {
          setError("Error al cargar datos en vivo");
          return;
        }
        const json = await response.json() as LiveDailyPlan;
        if (!cancelled) {
          setData(json);
          setError("");
        }
      } catch {
        if (!cancelled) setError("Error de conexión");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    setLoading(true);
    void load();
    // Auto-refresh by polling every ~15 s
    const interval = setInterval(() => {
      void load();
    }, LIVE_REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [date]);

  const selected = routes.find((route) => route.id === selectedRouteId);
  const passenger = follow?.kind === "passenger" && passengers.find((p) => p.id === follow.passengerId);

  return (
    <main className="live-page" lang="es">
      <header>
        <div className="live-toolbar">
          <h1>Mapa en vivo / Live map</h1>
          <label>
            Fecha:
            <input
              type="date"
              name="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedRouteId(null);
                setFollow(null);
                setPassengerQuery("");
              }}
            />
          </label>
          <PassengerSearch
            passengers={passengers}
            query={passengerQuery}
            onQuery={setPassengerQuery}
            onChoose={(passenger) => {
              const request = { kind: "passenger", passengerId: passenger.id } as const;
              setFollow(request);
              const routeId = followTarget(routes, request)?.routeId ?? null;
              if (routeId !== null) setSelectedRouteId(routeId);
            }}
          />
        </div>
        <OfficeNav />
        {loading && <p role="status">Actualizando...</p>}
        {error && <p role="alert">{error}</p>}
      </header>

      <div className="live-layout" data-testid="live-layout" style={{ display: "flex", flexWrap: "wrap" }}>
        <aside
          aria-label="Recorridos del día"
          className="live-panel"
          data-testid="live-panel"
          style={{ flex: "1 1 320px", minWidth: 0 }}
        >
          <h2>Recorridos ({routes.length})</h2>
          {data && !routes.length && <p>No hay recorridos planificados para este día.</p>}
          <ul>
            {routes.map((route) => (
              <RouteCard
                key={route.id}
                route={route}
                selected={route === selected}
                refreshFailed={!!error}
                onSelect={() => setSelectedRouteId(route === selected ? null : route.id)}
                onFollow={() => {
                  setFollow({ kind: "route", routeId: route.id });
                  setSelectedRouteId(route.id);
                }}
              />
            ))}
          </ul>
        </aside>

        <figure
          aria-label="Mapa de recorridos"
          data-testid="live-map-container"
          style={{ flex: "2 1 480px", minWidth: 0 }}
        >
          {follow && (
            <div className="live-follow">
              <div role="status">
                {passenger && <strong>{passenger.name}</strong>}
                {follow.kind === "route" && !target?.center && <strong>Recorrido #{follow.routeId}</strong>}
                {target ? <p data-testid="follow-label">{target.label}</p> : <p>Sin datos para seguir</p>}
              </div>
              <button type="button" data-testid="stop-follow" onClick={() => setFollow(null)} style={TAP_BUTTON}>Dejar de seguir</button>
            </div>
          )}
          <LiveMap
            routes={routes}
            selectedRouteId={selectedRouteId}
            refreshFailed={!!error}
            trail={trail}
            onSelectRoute={setSelectedRouteId}
            followCenter={target?.center ?? null}
            highlightedStopId={target?.highlightStopId ?? null}
            onManualMove={() => setFollow(null)}
          />
          <figcaption>
            <strong>{selected ? `Seleccionado: #${selected.id}` : "Sin selección"}</strong>
            Rastro: puntos medidos por el celular. No se conoce el trayecto entre puntos. Plan: línea punteada.
          </figcaption>
        </figure>
      </div>

      <footer role="note" className="eta-disclaimer" data-testid="eta-disclaimer">
        Las horas estimadas (ETA) son aproximadas (sin tráfico en tiempo real) <span lang="en">/ ETAs are approximate (no live traffic).</span>
      </footer>
    </main>
  );
}

