import { useEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from "react";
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

function statusLabel(status: string) {
  return status === "subio" ? "Subió" : status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ");
}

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
    <div
      className="live-search"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onQuery("");
          input.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onQuery("");
      }}
    >
      <label>
        Buscar Pasajero
        <input
          ref={input}
          type="search"
          name="passenger-search"
          placeholder="Nombre"
          size={16}
          autoComplete="off"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
      </label>
      {query.trim() !== "" && (
        matches.length === 0
          ? <p role="status">Ningún Pasajero del día coincide</p>
          : (
            <ul aria-label="Pasajeros encontrados" aria-live="polite">
              {matches.map((passenger) => (
                <li key={passenger.id}>
                  <button
                    type="button"
                    data-testid={`passenger-${passenger.id}`}
                    // Keep the search focused until click, even where buttons do not take mouse focus.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChoose(passenger);
                      onQuery("");
                      input.current?.focus();
                    }}
                  >{passenger.name}</button>
                </li>
              ))}
            </ul>
          )
      )}
    </div>
  );
}

type Age = ReturnType<typeof positionAge>;

function RouteCard({ route, selected, age, pickRef, onSelect, onFollow }: {
  route: LiveRoute;
  selected: boolean;
  age: Age;
  pickRef?: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onFollow: () => void;
}) {
  const { id, currentPosition } = route;
  return (
    <li
      className={selected ? "route-card selected" : "route-card"}
      data-testid={`route-card-${id}`}
      style={{ "--route": route.color } as CSSProperties}
    >
      <button
        ref={pickRef}
        type="button"
        className="route-pick"
        data-testid={`select-route-${id}`}
        aria-pressed={selected}
        aria-controls="route-detail"
        onClick={onSelect}
      >
        Recorrido #{id}
        <small>
          {age
            ? <span className={age.stale ? "stale" : "recent"} data-testid={`route-age-${id}`}>{age.label}</span>
            : currentPosition ? currentPositionLabel(currentPosition) : "Sin posición todavía"}
        </small>
      </button>
      <button
        type="button"
        data-testid={`follow-route-${id}`}
        aria-label={`Seguir al Recorrido #${id}`}
        onClick={onFollow}
      >Seguir</button>
    </li>
  );
}

function RouteDetail({ route, age }: { route: LiveRoute; age: Age }) {
  const { id, currentPosition, lastMarca, nextStop } = route;
  const hasEstimate = lastMarca || currentPosition;
  return (
    <>
      <div className="live-row">
        <h2>Recorrido #{id}</h2>
        <span>{statusLabel(route.status)}</span>
      </div>
      <h3 data-testid={`route-vehicle-${id}`}>{route.vehicle.plate}</h3>
      <p>Chofer: <span data-testid={`route-driver-${id}`}>{route.driver.name}</span></p>

      <div className="live-detail-group">
        <small>Posición</small>
        <div className="live-row">
          {currentPosition
            ? <span data-testid={`route-position-${id}`}>{currentPositionLabel(currentPosition)}</span>
            : <strong>Sin posición todavía</strong>}
          {age && <strong className={age.stale ? "stale" : "recent"}>{age.label}</strong>}
        </div>
      </div>

      <div className="live-detail-group">
        <small>Próxima parada</small>
        <h3 data-testid={`route-next-stop-${id}`}>{nextStop?.placeName ?? "Sin paradas pendientes"}</h3>
        {nextStop && (
          <>
            <p>{nextStop.passengerName} ({nextStop.kind === "pickup" ? "Subida" : "Bajada"})</p>
            <div className="live-row route-time">
              <strong>{hasEstimate ? "ETA:" : "Hora planificada:"}</strong>{" "}
              <span data-testid={`route-eta-${id}`}>
                {hasEstimate ? nextStop.eta ?? "No disponible" : nextStop.plannedTime}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="live-detail-group">
        <small>Pasajeros a bordo: <span data-testid={`route-boarded-${id}`}>{route.childrenOnBoard}</span></small>
        {route.passengersOnBoard.length > 0 && (
          <span className="route-passengers" data-testid={`route-boarded-names-${id}`}>
            {route.passengersOnBoard.map((passenger) => passenger.name).join(", ")}
          </span>
        )}
      </div>
      <details>
        <summary>Paradas ({route.stops.length})</summary>
        {lastMarca && <p>Última marca: {statusLabel(lastMarca.kind)} a las {lastMarca.phoneTimeHhmi}</p>}
        <ol>
          {route.stops.map((stop) => (
            <li key={stop.id}>
              <strong>{stop.passengerName}</strong> ({stop.kind === "pickup" ? "Subida" : "Bajada"}) - {stop.placeName}
              <small>
                Planificada: {stop.plannedTime}
                {stop.eta && <> · ETA: <strong>{stop.eta}</strong></>}
                {stop.eta === null && hasEstimate && !stop.completed && <> · ETA: <em>no disponible</em></>}
                {" "}· Estado: {stop.completed ? statusLabel(stop.status) : "Pendiente"}
              </small>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}

export function LiveMapPage({ initialData, initialFollow = null }: { initialData?: LiveDailyPlan; initialFollow?: FollowRequest | null } = {}) {
  const [date, setDate] = useState(todayInPlanZone);
  const [data, setData] = useState<LiveDailyPlan | null>(initialData ?? null);
  const [loading, setLoading] = useState(initialData ? false : true);
  const [error, setError] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const pickRef = useRef<HTMLButtonElement>(null);
  // Undefined waits for the first plan. Null is an explicit deselection, even after polling.
  const [selection, setSelection] = useState<number | null | undefined>(() =>
    initialData && (followTarget(initialData.routes, initialFollow)?.routeId ?? initialData.routes[0]?.id)
  );
  const [trail, setTrail] = useState<RouteTrail | null>(null);
  const [follow, setFollow] = useState<FollowRequest | null>(initialFollow);
  const [passengerQuery, setPassengerQuery] = useState("");
  const routes = data?.routes ?? [];
  // Recomputed on every live refresh, so the map follows the fresh position (issue #140)
  const target = useMemo(() => followTarget(routes, follow), [data, follow]);
  const passengers = useMemo(() => dayPassengers(routes), [data]);
  const selected = routes.find((route) => route.id === selection);
  const selectedRouteId = selected?.id ?? null;
  const now = Date.now();
  const ageOf = (route: LiveRoute) => route.currentPosition && positionAge(route.currentPosition, route.status, now, !!error);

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
          setSelection((id) => id === undefined ? followTarget(json.routes, initialFollow)?.routeId ?? json.routes[0]?.id : id);
          setUpdatedAt(new Date().toLocaleTimeString("es-AR", { timeZone: PLAN_TIME_ZONE, hour: "2-digit", minute: "2-digit" }));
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

  const passenger = follow?.kind === "passenger" && passengers.find((p) => p.id === follow.passengerId);

  return (
    <main className="live-page" lang="es">
      <header>
        <div className="live-toolbar">
          <button
            type="button"
            className="live-brand"
            aria-expanded={navOpen}
            aria-controls="office-navigation"
            onClick={() => setNavOpen(!navOpen)}
          >
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#1650c6" />
              <path d="M10 26V15Q10 10 15 10H26V21Q26 26 21 26H16" stroke="white" fill="none" strokeWidth="2.5" />
              <circle cx="10" cy="26" r="4" fill="#94f3c5" />
              <circle cx="26" cy="10" r="4" fill="white" />
            </svg>
            Oficina
          </button>
          <h1>Mapa en vivo <span lang="en">/ Live map</span></h1>
          {updatedAt && data && !error && <span className="live-clock">Última consulta · {updatedAt}</span>}
          <label>
            Fecha:
            <input
              type="date"
              name="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setData(null);
                setError("");
                setSelection(null);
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
              if (routeId !== null) setSelection(routeId);
            }}
          />
        </div>
        <div id="office-navigation" className={navOpen ? "" : "live-nav-closed"}>
          <OfficeNav />
        </div>
        {loading && <p role="status">Actualizando...</p>}
        {error && <p role="alert">{error}</p>}
      </header>

      <section className="live-routes" aria-label="Recorridos del día">
        <h2>Recorridos ({routes.length})</h2>
        {data && !routes.length && <p>No hay recorridos planificados para este día.</p>}
        <ul>
          {routes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              selected={route === selected}
              age={ageOf(route)}
              pickRef={route === (selected ?? routes[0]) ? pickRef : undefined}
              onSelect={() => setSelection(route === selected ? null : route.id)}
              onFollow={() => {
                setFollow({ kind: "route", routeId: route.id });
                setSelection(route.id);
              }}
            />
          ))}
        </ul>
      </section>

      <div className="live-layout" data-testid="live-layout">
        <aside
          id="route-detail"
          aria-label="Detalle del recorrido"
          className="live-panel" data-testid="live-panel"
          aria-live="polite"
          tabIndex={0}
        >
          {selected
            ? <RouteDetail key={selected.id} route={selected} age={ageOf(selected)} />
            : routes.length > 0 && <p>Elegí un recorrido para ver sus paradas.</p>}
        </aside>

        <figure
          aria-label="Mapa de recorridos"
          data-testid="live-map-container"
        >
          {follow && (
            <div className="live-follow">
              <div role="status">
                {passenger && <strong>{passenger.name}</strong>}
                {follow.kind === "route" && !target?.center && <strong>Recorrido #{follow.routeId}</strong>}
                {target ? <p data-testid="follow-label">{target.label}</p> : <p>Sin datos para seguir</p>}
              </div>
              <button
                type="button"
                data-testid="stop-follow"
                onClick={() => {
                  setFollow(null);
                  pickRef.current?.focus();
                }}
              >Dejar de seguir</button>
            </div>
          )}
          <LiveMap
            routes={routes}
            selectedRouteId={selectedRouteId}
            refreshFailed={!!error}
            trail={trail}
            day={date}
            followedRouteId={target?.routeId ?? null}
            followCenter={target?.center ?? null}
            highlightedStopId={target?.highlightStopId ?? null}
            onManualMove={() => setFollow(null)}
          />
          <figcaption style={{ "--route": selected?.color } as CSSProperties}>
            <strong>{selected ? `Seleccionado: #${selected.id}` : "Sin selección"}</strong>
            <span className="live-dots"><b>Rastro:</b> puntos medidos por el celular. No se conoce el trayecto entre puntos.</span>
            <span className="live-dash"><b>Plan:</b> línea punteada.</span>
          </figcaption>
        </figure>
      </div>

      <footer role="note" className="eta-disclaimer" data-testid="eta-disclaimer">
        Las horas estimadas (ETA) son aproximadas (sin tráfico en tiempo real) <span lang="en">/ ETAs are approximate (no live traffic).</span>
      </footer>
    </main>
  );
}

