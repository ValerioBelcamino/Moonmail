export type Cell = [number, number];
export type RobotModel = "Wick" | "Skim" | "Jack" | "Patch";
type RobotPositions = Partial<Record<string, Cell>>;
export interface Motion {
  kind: string;
  actor: string;
  from: string;
  to: string;
  start: number;
  end: number;
}
export interface YardOrder {
  id: string;
  route: string;
  coach: string;
  row: number;
  picker: string;
  courier: string;
  shelf: Cell;
  handoff: Cell;
  deck: Cell;
  hatch: Cell;
  berth: Cell;
  unload: Cell;
  desk: Cell;
  door: Cell;
  lift: Cell;
}
interface BaseLayout {
  width: number;
  depth: number;
  wall: number;
  gates: Record<string, Cell>;
  obstacles: Cell[];
  starts: RobotPositions;
  lift?: Cell;
  baggage?: Cell;
  desk?: Cell;
  destination?: string;
}
export interface StationLayout extends BaseLayout {
  yard?: never;
  shelf: Cell;
  socket: Cell;
  berths: Cell[][];
}
interface YardLayout extends BaseLayout {
  yard: { orders: YardOrder[]; bodies: Record<string, RobotModel> };
}
export type Layout = StationLayout | YardLayout;
export interface Scenario {
  mission?: "mail" | "yard";
  mail_fault?: "forks" | "hatch" | "address" | null;
  seed: number;
  jam: boolean;
  parcel_cm: number;
  service_kit?: "off" | "driver" | "probe";
  fork_fault?: boolean;
  fleet?: YardFleet | null;
}
export interface YardFleet {
  orders: number; pickers: number; couriers: number; forklifts: number; mechanics: number;
}
export interface FleetGraph {
  skills: {robot: string; body: string; reach_cm: number; height_cm: number; skill: string}[];
  mounts: {robot: string; mounted: string; provides: string | null; fits: string | null}[];
}
export interface Frame {
  tick: number;
  robots: RobotPositions;
  cargoByBag?: Record<
    string,
    { holder: string; stage: string; manifest: string }
  >;
  holder: string;
  shutter: boolean;
  fork_online?: boolean;
  signal?: string;
  manifest?: string;
  motion?: Motion;
}
export interface PlanGraph {
  revision: number;
  nodes: {
    uid: string;
    op: string;
    label: string;
    state: string;
    actor: string;
  }[];
  edges: { source: string; target: string }[];
}
export interface DispatchInput {
  orders?: Record<
    string,
    { holder: string; coach: string; address: string; waybill: string }
  >;
  goal: string;
  world: Record<string, string>;
  current_holder: string;
  destination: string;
  retained: Record<string, { actor: string; after: string[] }>;
  loading_equipment_by_required_cargo?: Record<string, Record<string, string>>;
  instrument_interfaces: NonNullable<DepotEvent["service_interfaces"]>;
  operators: Record<
    string,
    {
      requires: Record<string, string>;
      establishes: Record<string, string>;
      effort: number;
      eligible_and_approach: Record<string, number>;
    }
  >;
}
export interface DepotEvent {
  observation?: { fact: string; before: string; after: string };
  modelInput?: DispatchInput;
  targetRevision?: number;
  bindings?: Record<string, string>;
  active?: string[];
  feedback?: { counterexample: string };
  planGraph?: PlanGraph;
  op?: string;
  uid?: string;
  new?: string[];
  retained?: string[];
  issues?: { uid: string; fact: string; expected: string; actual: string }[];
  proposal?: { steps: { op: string; actor: string; after: string[] }[] };

  seq: number;
  tick: number;
  kind: string;
  title: string;
  actors: string[];
  reason?: string;
  motion?: Motion;
  service_interfaces?: {
    robot: string;
    instrument: string;
    fits: string;
    needs: string;
    patient?: string;
  }[];
  proof?: GraphProof;
  controller?: string;
  tools?: { tool: string; usage: number; result?: unknown }[];
}
export interface Episode {
  version: 1;
  id: string;
  controller: string;
  scenario: Scenario;
  layout: Layout;
  fleetGraph: FleetGraph;
  outcome: string;
  frames: Frame[];
  events: DepotEvent[];
}

export interface GraphProof {
  query: string;
  bindings: Record<string, number | string>;
  rows: Record<string, string | number | boolean>[];
  nodes: string[];
  links: string[];
  holder: string;
  state: Record<string, string>;
}
