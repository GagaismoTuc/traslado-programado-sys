import { useEffect, useMemo, useState } from "react";
import type { LiveDailyPlan } from "@traslado/api";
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
  return (
    <div style={{ flex: "1 1 280px", minWidth: 0 }}>
      <label style={{ display: "block" }}>
        <strong>Buscar Pasajero</strong>
        <input
          type="search"
          name="passenger-search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          style={{ display: "block", width: "100%", maxWidth: "360px", boxSizing: "border-box", minHeight: "44px", fontSize: "16px", marginTop: "4px" }}
        />
      </label>
      {query.trim() !== "" && (
        matches.length === 0
          ? <p style={{ color: "#6c757d" }}>Ningún Pasajero del día coincide</p>
          : (
            <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {matches.map((passenger) => (
                <li key={passenger.id}>
                  <button type="button" data-testid={`passenger-${passenger.id}`} onClick={() => onChoose(passenger)} style={TAP_BUTTON}>{passenger.name}</button>
                </li>
              ))}
            </ul>
          )
      )}
    </div>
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

  return (
    <main style={{ padding: "16px", maxWidth: "1400px", margin: "0 auto" }}>
      <h1>Mapa en vivo / Live map</h1>
      <OfficeNav />

      <div style={{ marginTop: "12px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
        <label>
          <strong>Fecha:</strong>{" "}
          <input
            type="date"
            name="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setSelectedRouteId(null);
              setFollow(null);
            }}
          />
        </label>
        {loading && <span role="status">Actualizando...</span>}
      </div>

      <div style={{ marginBottom: "16px", display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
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
        {follow && (
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            {target && <p role="status" data-testid="follow-label" style={{ margin: 0, fontWeight: 600 }}>{target.label}</p>}
            <button type="button" onClick={() => setFollow(null)} style={TAP_BUTTON}>Dejar de seguir</button>
          </div>
        )}
      </div>

      <div
        role="note"
        className="eta-disclaimer"
        data-testid="eta-disclaimer"
        style={{
          backgroundColor: "#fff3cd",
          color: "#664d03",
          border: "1px solid #ffecb5",
          borderRadius: "6px",
          padding: "10px 14px",
          marginBottom: "16px",
          fontSize: "14px",
          fontWeight: 500,
        }}
      >
        ⚠️ Las horas estimadas (ETA) son aproximadas (sin tráfico en tiempo real) / ETAs are approximate (no live traffic).
      </div>

      {error && <p role="alert" style={{ color: "#b02a37" }}>{error}</p>}

      {/* Panel and map side by side on a computer; they stack on the planificadora's phone */}
      <div data-testid="live-layout" style={{ display: "flex", flexWrap: "wrap", gap: "20px" }}>
        {/* Panel listing per Recorrido */}
        <aside
          aria-label="Recorridos del día"
          className="live-panel"
          data-testid="live-panel"
          style={{
            flex: "1 1 320px",
            minWidth: 0,
            boxSizing: "border-box",
            backgroundColor: "#fdfdfd",
            border: "1px solid #dee2e6",
            borderRadius: "8px",
            padding: "16px",
            maxHeight: "75vh",
            overflowY: "auto",
          }}
        >
          <h2 style={{ marginTop: 0 }}>Recorridos ({data?.routes.length ?? 0})</h2>

          {(!data || data.routes.length === 0) && (
            <p style={{ color: "#6c757d" }}>No hay recorridos planificados para este día.</p>
          )}

          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {data?.routes.map((route) => {
              const isSelected = selectedRouteId === route.id;
              const age = route.currentPosition ? positionAge(route.currentPosition, route.status) : null;
              return (
                <li
                  key={route.id}
                  data-testid={`route-card-${route.id}`}
                  onClick={() => setSelectedRouteId(isSelected ? null : route.id)}
                  style={{
                    border: isSelected ? `2px solid ${route.color}` : "1px solid #e9ecef",
                    borderLeft: `6px solid ${route.color}`,
                    borderRadius: "6px",
                    padding: "12px",
                    marginBottom: "12px",
                    backgroundColor: isSelected ? "#f8f9fa" : "#ffffff",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <span style={{ fontWeight: 600, fontSize: "16px" }}>
                      Recorrido #{route.id}
                    </span>
                    <button
                      type="button"
                      data-testid={`follow-route-${route.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFollow({ kind: "route", routeId: route.id });
                        setSelectedRouteId(route.id);
                      }}
                      style={TAP_BUTTON}
                    >
                      Seguir
                    </button>
                    <span
                      style={{
                        fontSize: "12px",
                        padding: "2px 8px",
                        borderRadius: "10px",
                        backgroundColor: route.status === "en_curso" ? "#d1e7dd" : "#e2e3e5",
                        color: route.status === "en_curso" ? "#0f5132" : "#41464b",
                        fontWeight: 500,
                      }}
                    >
                      {route.status}
                    </span>
                  </div>

                  <div style={{ fontSize: "14px", lineHeight: "1.6" }}>
                    <div>
                      <strong>Vehículo:</strong> <span data-testid={`route-vehicle-${route.id}`}>{route.vehicle.plate}</span>
                    </div>
                    <div>
                      <strong>Chofer:</strong> <span data-testid={`route-driver-${route.id}`}>{route.driver.name}</span>
                    </div>
                    <div>
                      <strong>Pasajeros a bordo:</strong>{" "}
                      <span data-testid={`route-boarded-${route.id}`}>{route.childrenOnBoard}</span>
                      {route.passengersOnBoard.length > 0 && (
                        <>
                          {" "}(<span data-testid={`route-boarded-names-${route.id}`}>
                            {route.passengersOnBoard.map((passenger) => passenger.name).join(", ")}
                          </span>)
                        </>
                      )}
                    </div>
                    <div>
                      <strong>Próxima parada:</strong>{" "}
                      <span data-testid={`route-next-stop-${route.id}`}>
                        {route.nextStop
                          ? `${route.nextStop.passengerName} (${route.nextStop.kind === "pickup" ? "Subida" : "Bajada"}) - ${route.nextStop.placeName}`
                          : "Sin paradas pendientes"}
                      </span>
                    </div>
                    <div>
                      {route.lastMarca || route.currentPosition ? (
                        <>
                          <strong>ETA:</strong>{" "}
                          <span
                            data-testid={`route-eta-${route.id}`}
                            style={{ fontWeight: 600, color: route.nextStop?.eta ? "#0d6efd" : "inherit" }}
                          >
                            {route.nextStop ? (route.nextStop.eta ?? "No disponible") : "-"}
                          </span>
                        </>
                      ) : (
                        <>
                          <strong>Hora planificada:</strong>{" "}
                          <span data-testid={`route-eta-${route.id}`}>
                            {route.nextStop ? route.nextStop.plannedTime : "-"}
                          </span>
                        </>
                      )}
                    </div>
                    {route.currentPosition && (
                      <div style={{ color: "#495057", fontSize: "13px", marginTop: "4px" }}>
                        <strong>Posición:</strong>{" "}
                        <span data-testid={`route-position-${route.id}`}>{currentPositionLabel(route.currentPosition)}</span>
                        {age && (
                          <>
                            {" · "}
                            <span data-testid={`route-age-${route.id}`}>{age.label}</span>
                          </>
                        )}
                      </div>
                    )}
                    {route.lastMarca && (
                      <div style={{ color: "#495057", fontSize: "13px", marginTop: "4px" }}>
                        <em>
                          Última marca: {route.lastMarca.kind} a las {route.lastMarca.phoneTimeHhmi}
                        </em>
                      </div>
                    )}
                  </div>

                  {/* Stop list for this route */}
                  <details style={{ marginTop: "10px", fontSize: "13px" }} open={isSelected}>
                    <summary style={{ cursor: "pointer", color: "#0d6efd" }}>
                      Paradas ({route.stops.length})
                    </summary>
                    <ol style={{ paddingLeft: "20px", marginTop: "8px" }}>
                      {route.stops.map((stop) => (
                        <li key={stop.id} style={{ marginBottom: "6px" }}>
                          <span>
                            <strong>{stop.passengerName}</strong> ({stop.kind === "pickup" ? "Subida" : "Bajada"}):{" "}
                            {stop.placeName}
                          </span>
                          <div style={{ color: "#6c757d", fontSize: "12px" }}>
                            Planificada: {stop.plannedTime}
                            {stop.eta && <> | ETA: <strong style={{ color: "#0d6efd" }}>{stop.eta}</strong></>}
                            {stop.eta === null && (route.lastMarca || route.currentPosition) && !stop.completed && <> | ETA: <em>no disponible</em></>}
                            {" "}| Estado: {stop.completed ? stop.status : "Pendiente"}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </details>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Map view */}
        <div
          data-testid="live-map-container"
          style={{ flex: "2 1 480px", minWidth: 0, borderRadius: "8px", overflow: "hidden", border: "1px solid #dee2e6" }}
        >
          <p style={{ margin: "8px 12px" }}>
            Rastro: puntos medidos por el celular. No se conoce el trayecto entre puntos. Plan: línea punteada.
          </p>
          <LiveMap
            routes={routes}
            selectedRouteId={selectedRouteId}
            trail={trail}
            onSelectRoute={setSelectedRouteId}
            followCenter={target?.center ?? null}
            highlightedStopId={target?.highlightStopId ?? null}
            onManualMove={() => setFollow(null)}
          />
        </div>
      </div>
    </main>
  );
}

