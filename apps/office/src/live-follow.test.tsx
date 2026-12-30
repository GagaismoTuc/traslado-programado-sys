import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { LiveRoute, LiveStop } from "@traslado/api";
import { LIVE_REFRESH_MS, LiveMapPage } from "./LiveMapPage";

class DomNode {
  parentNode: DomNode | null = null;
  childNodes: DomNode[] = [];
  style = { setProperty: vi.fn() };
  focus = vi.fn();
  namespaceURI = "http://www.w3.org/1999/xhtml";
  attrs = new Map<string, string>();
  listeners = new Map<string, Set<EventListener>>();
  constructor(public nodeName: string, public nodeType = 1, public nodeValue = "") {}
  get ownerDocument() { return document; }
  get tagName() { return this.nodeName; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild(): DomNode | null { return this.childNodes.at(-1) ?? null; }
  get nextSibling(): DomNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  get textContent(): string {
    return this.nodeType === 3 ? this.nodeValue : this.childNodes.map(child => child.textContent).join("");
  }
  set textContent(value: string) {
    for (const child of [...this.childNodes]) this.removeChild(child);
    if (value) this.appendChild(new DomNode("#text", 3, value));
  }
  appendChild(child: DomNode) { return this.insertBefore(child, null); }
  insertBefore(child: DomNode, before: DomNode | null) {
    child.parentNode?.removeChild(child);
    child.parentNode = this;
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child);
    return child;
  }
  removeChild(child: DomNode) {
    if (child.parentNode !== this) throw new Error("Not a child");
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
  }
  setAttribute(key: string, value: string) { this.attrs.set(key, String(value)); }
  removeAttribute(key: string) { this.attrs.delete(key); }
  getAttribute(key: string) { return this.attrs.get(key) ?? null; }
  addEventListener(type: string, listener: EventListener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: EventListener) { this.listeners.get(type)?.delete(listener); }
  find(testId: string): DomNode | undefined {
    if (this.getAttribute("data-testid") === testId) return this;
    for (const child of this.childNodes) {
      const match = child.find(testId);
      if (match) return match;
    }
  }
}

type Point = [number, number];
const centers: Point[] = [];
const markers = new Set<TestMarker>();
class TestMarker {
  point!: Point;
  constructor(public options: { element: HTMLElement }) {}
  setLngLat(point: Point) { this.point = point; return this; }
  setPopup() { return this; }
  addTo() { markers.add(this); return this; }
  remove() { markers.delete(this); }
}

let map: TestMap;
class TestMap extends EventTarget {
  constructor() { super(); map = this; }
  on(type: string, callback: EventListener) { this.addEventListener(type, callback); }
  off(type: string, callback: EventListener) { this.removeEventListener(type, callback); }
  emit(type: string, originalEvent?: Event) {
    this.dispatchEvent(Object.assign(new Event(type), { originalEvent }));
  }
  easeTo({ center }: { center: Point }) {
    centers.push(center);
    for (const type of ["movestart", "move", "moveend"]) this.emit(type);
  }
  fitBounds = vi.fn();
  getLayer() { return undefined; }
  getSource() { return undefined; }
  remove() {}
}

vi.mock("maplibre-gl", () => ({
  LngLatBounds: class {
    points: Point[] = [];
    extend(point: Point) { this.points.push(point); }
    isEmpty() { return !this.points.length; }
  },
  Map: TestMap, Marker: TestMarker, setWorkerUrl: vi.fn(),
  Popup: class { setDOMContent() { return this; } },
}));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({ default: "synthetic" }));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("./OfficeNav", () => ({ OfficeNav: () => null }));
vi.mock("./api", () => ({
  send: async () => {
    if (routes === null) throw new Error("offline");
    return Response.json({ routes });
  },
  redirectUnauthorized: async () => false,
  fetchRouteTrail: async () => [],
}));

function route(id: number, longitude: number | null, stops: LiveStop[] = []): LiveRoute {
  return {
    id, status: "en_curso", driver: { id, name: `Test ${id}` }, vehicle: { id, plate: `TEST${id}` },
    color: "#123456", childrenOnBoard: 0, passengersOnBoard: [], lastMarca: null,
    geometry: [], stops, nextStop: null,
    currentPosition: longitude === null ? null : {
      source: "posicion", longitude, latitude: id, accuracyMeters: 5,
      phoneTime: new Date().toISOString(), phoneTimeHhmi: "08:00",
    },
  };
}

let routes: LiveRoute[] | null;
let container: DomNode;
let root: Root;
async function mount(passenger?: LiveStop) {
  vi.useFakeTimers({ now: new Date("2030-01-02T11:00:00Z"), toFake: ["Date", "setInterval", "clearInterval"] });
  const win = { HTMLIFrameElement: class {}, HTMLElement: DomNode, Node: DomNode };
  const doc = Object.assign(new DomNode("#document", 9), {
    defaultView: win, body: new DomNode("BODY"), documentElement: new DomNode("HTML"),
    createElementNS: (ns: string, tag: string) => Object.assign(new DomNode(tag), { namespaceURI: ns }),
    createElement: (tag: string) => new DomNode(tag.toUpperCase()),
    createTextNode: (value: string) => new DomNode("#text", 3, value),
    createComment: (value: string) => new DomNode("#comment", 8, value),
  });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", Object.assign(win, { document: doc }));
  vi.stubGlobal("document", doc);
  container = doc.body.appendChild(new DomNode("DIV"));
  routes = [route(1, 10, passenger ? [passenger] : []), route(2, 20)];
  root = createRoot(container as unknown as Element);
  await act(async () => {
    root.render(<LiveMapPage initialFollow={passenger && { kind: "passenger", passengerId: passenger.passengerId }} />);
  });
  await act(async () => {
    await vi.dynamicImportSettled();
    map.emit("load");
  });
}

afterEach(async () => {
  await act(async () => root?.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  centers.length = 0;
  markers.clear();
});

async function follow() {
  const target = container.find("follow-route-1");
  expect(target?.textContent).toBe("Seguir");
  await click("follow-route-1");
}

async function click(testId: string) {
  const target = container.find(testId);
  expect(target?.nodeName).toBe("BUTTON");
  await act(async () => {
    const click = new Event("click", { bubbles: true });
    Object.defineProperty(click, "target", { value: target });
    container.listeners.get("click")?.forEach(listener => listener(click));
  });
}

async function refresh(next: LiveRoute[] | null) {
  routes = next;
  await act(async () => { await vi.advanceTimersByTimeAsync(LIVE_REFRESH_MS); });
}

function vehicles() {
  return [...markers].filter(marker => marker.options.element.className.split(" ").includes("live-vehicle-marker"))
    .map(marker => marker.point);
}

const label = () => container.find("follow-label")?.textContent;
const following = "Siguiendo al Recorrido #1";

const trackedVehicles = () => [...markers].filter(m => m.options.element.className.includes("live-vehicle-followed"))
  .map(m => m.point);

it("features one route without following, frames the day once and remembers explicit deselection", async () => {
  await mount();
  const panel = () => container.find("live-panel")!.textContent;
  expect(panel()).toContain("TEST1");
  expect(panel()).toContain("Sin paradas pendientes");
  expect(panel()).not.toContain("TEST2");
  expect(container.find("route-card-1")?.textContent).not.toContain("TEST1");
  expect(container.find("select-route-1")?.getAttribute("aria-pressed")).toBe("true");
  expect(map.fitBounds).toHaveBeenCalledWith(expect.objectContaining({ points: [[10, 1], [20, 2]] }), expect.objectContaining({ duration: 0 }));
  await refresh([route(2, 21), route(1, 11)]);
  expect(panel()).toContain("TEST1");
  await click("select-route-1");
  await refresh([route(1, 12), route(2, 22)]);
  expect(panel()).toBe("Elegí un recorrido para ver sus paradas.");
  expect(container.find("live-map-container")?.textContent).toContain("Sin selección");
  expect(container.find("stop-follow")).toBeUndefined();
  expect(trackedVehicles()).toEqual([]);
  expect(centers).toEqual([]);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
});

it("lets the operator select a different trail without changing which vehicle is followed", async () => {
  await mount();
  await follow();
  const selected = (id: number) => container.find(`select-route-${id}`)?.getAttribute("aria-pressed");
  expect(selected(1)).toBe("true");
  await click("select-route-2");
  expect(selected(1)).toBe("false");
  expect(selected(2)).toBe("true");
  expect(container.find("live-panel")?.textContent).toContain("TEST2");
  expect(container.find("live-panel")?.textContent).not.toContain("TEST1");
  expect(trackedVehicles()).toEqual([[10, 1]]);
  expect(container.find("live-map-container")?.textContent).toContain("Seleccionado: #2");
  expect(label()).toBe(following);
  await click("select-route-2");
  expect(selected(2)).toBe("false");
  expect(container.find("live-panel")?.textContent).toBe("Elegí un recorrido para ver sus paradas.");
  expect(trackedVehicles()).toEqual([[10, 1]]);
  expect(label()).toBe(following);
  expect(centers).toEqual([[10, 1]]);
});

it("distinguishes a route in progress from a current, missing or stale phone position", async () => {
  await mount();
  const old = route(3, 30);
  old.currentPosition!.phoneTime = new Date(Date.now() - 180_000).toISOString();
  await refresh([route(1, 10), route(2, null), old]);
  await click("select-route-2");
  expect(container.find("live-panel")?.textContent).toContain("En curso");
  expect(container.find("live-panel")?.textContent).toContain("Sin posición todavía");
  expect(container.find("route-card-2")?.textContent).toContain("Sin posición todavía");
  expect(container.find("route-age-2")).toBeUndefined();
  await click("select-route-3");
  expect(container.find("live-panel")?.textContent).toContain("sin posición desde 08:00");
  expect(container.find("route-position-3")?.textContent).toBe("Celular, 08:00");
  expect(container.find("route-age-3")?.textContent).toBe("sin posición desde 08:00");
  expect(container.find("route-age-1")?.textContent).toBe("en vivo");
  await click("select-route-1");
  await refresh(null);
  expect(container.find("live-panel")?.textContent).toContain("Sin actualizar");
  expect(container.find("route-card-1")?.textContent).not.toContain("en vivo");
  expect(container.find("route-position-1")?.textContent).toBe("Celular, 08:00");
});

it("identifies a vehicle by route on the map and names the interactive marker", async () => {
  await mount();
  const vehicle = [...markers][0].options.element;
  expect(vehicle.textContent).toContain("#1");
  expect(vehicle.role).toBe("button");
  expect(vehicle.ariaLabel).toContain("TEST1");
  expect(vehicle.ariaLabel).toContain("en vivo");
  await refresh(null);
  expect([...markers][0].options.element.title).not.toContain("en vivo");
});

it("Dejar de seguir leaves the selected trail and fresh positions in place without recentering", async () => {
  await mount();
  await follow();
  expect(container.find("stop-follow")?.textContent).toBe("Dejar de seguir");
  await click("stop-follow");
  expect(trackedVehicles()).toEqual([]);
  expect(container.find("select-route-1")?.focus).toHaveBeenCalledTimes(1);
  await refresh([route(1, 12)]);
  expect(label()).toBeUndefined();
  expect(container.find("select-route-1")?.getAttribute("aria-pressed")).toBe("true");
  expect(vehicles()).toEqual([[12, 1]]);
  expect(centers).toEqual([[10, 1]]);
});

it("keeps the selected route centered through live polls, reordering, resize and programmatic zoom", async () => {
  await mount();
  expect(centers).toEqual([]);
  await follow();
  expect(label()).toBe(following);
  expect(centers).toEqual([[10, 1]]);
  await act(async () => {
    for (const type of ["movestart", "move", "resize", "moveend", "zoomstart", "zoom", "zoomend"]) map.emit(type);
  });
  for (const x of [11, 12, 13]) {
    await refresh([route(2, x + 10), route(1, x)]);
    expect(label()).toBe(following);
    expect(container.find("route-age-1")?.textContent).toBe("en vivo");
    expect(vehicles()).toEqual([[x + 10, 2], [x, 1]]);
    expect(centers.at(-1)).toEqual([x, 1]);
  }
  expect(centers).toEqual([[10, 1], [11, 1], [12, 1], [13, 1]]);
});

it.each([["dragstart", "mousemove"], ["zoomstart", "wheel"]])(
  "stops on manual %s, updates markers independently and waits for Seguir",
  async (type, input) => {
    await mount();
    await follow();
    expect(label()).toBe(following);
    await act(async () => { map.emit(type, new Event(input)); });
    expect(label()).toBeUndefined();
    expect(container.textContent).not.toContain("Dejar de seguir");
    await refresh([route(1, 11)]);
    expect(label()).toBeUndefined();
    expect(vehicles()).toEqual([[11, 1]]);
    expect(centers).toEqual([[10, 1]]);
    await follow();
    expect(label()).toBe(following);
    await refresh([route(1, 12)]);
    expect(centers).toEqual([[10, 1], [11, 1], [12, 1]]);
  },
);

it("distinguishes missing position, missing route and network failure without switching vehicles", async () => {
  await mount();
  await follow();
  await refresh([route(1, null), route(2, 21)]);
  expect(label()).toBe("Sin posición todavía");
  expect(container.find("route-position-1")).toBeUndefined();
  expect(vehicles()).toEqual([[21, 2]]);
  expect(centers).toEqual([[10, 1]]);
  await refresh([route(2, 22)]);
  expect(label()).toBeUndefined();
  expect(container.textContent).toContain("Dejar de seguir");
  expect(vehicles()).toEqual([[22, 2]]);
  expect(centers).toEqual([[10, 1]]);
  await refresh([route(1, 13)]);
  expect(label()).toBe(following);
  expect(centers).toEqual([[10, 1], [13, 1]]);
  await refresh(null);
  expect(container.textContent).toContain("Error de conexión");
  expect(label()).toBe(following);
  expect(vehicles()).toEqual([[13, 1]]);
  expect(centers).toEqual([[10, 1], [13, 1]]);
  await refresh([route(2, 25), route(1, 15)]);
  expect(container.textContent).not.toContain("Error de conexión");
  expect(label()).toBe(following);
  expect(vehicles()).toEqual([[25, 2], [15, 1]]);
  expect(centers).toEqual([[10, 1], [13, 1], [15, 1]]);
});

it("keeps following a passenger from planned pickup to boarding", async () => {
  const pickup: LiveStop = {
    id: 5, position: 1, transferId: 8, passengerId: 9, passengerName: "Test A", placeName: "Test B",
    kind: "pickup", targetTime: "08:10", plannedTime: "08:05", eta: null, delivered: null,
    longitude: 30, latitude: 3, status: "planificado", completed: false,
  };
  await mount(pickup);
  expect(label()).toBe("Lo busca el Recorrido #1, 08:05 planificada");
  expect(trackedVehicles()).toEqual([[10, 1]]);
  const highlighted = () => [...markers].filter(m => m.options.element.className.includes("highlighted"));
  expect(highlighted().map(m => m.point)).toEqual([[30, 3]]);
  await refresh([route(2, 21), route(1, 11, [{ ...pickup, status: "subio", completed: true }])]);
  expect(label()).toBe("A bordo del Recorrido #1 (Chofer Test 1)");
  expect(highlighted()).toEqual([]);
  expect(centers).toEqual([[10, 1], [11, 1]]);
});
