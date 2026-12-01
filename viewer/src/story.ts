import "./story.css";
import { Depot } from "./scene";
import { FloorPlan } from "./grid";
import { eventLink, markNode } from "./storyFocus";
import { dispatchDrawing } from "./dispatchDrawing";
import { drawEmbodiment } from "./embodiment";
import { readFleet, resizeBays, setFleet } from "./fleetControls";
import { stationWalkthrough } from "./walkthrough";
import type { Episode, DepotEvent, Frame } from "./types";
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const put = (id: string, s: string) => {
  el(id).textContent = s;
};
const project = el<HTMLDialogElement>("projector"),
  sources = el<HTMLDialogElement>("sources"),
  slider = el<HTMLInputElement>("time");
const recovery = el<HTMLFieldSetElement>("recovery");
const toolButtons = recovery.querySelectorAll<HTMLButtonElement>("button");
let recoveryTick: number | undefined;
const guide = stationWalkthrough();
const replaySite = import.meta.env.MODE === "replay";
let stage: Depot | FloorPlan;
try {
  stage = new Depot(el("world"));
} catch {
  stage = new FloorPlan(el("world"));
  el<HTMLButtonElement>("map").disabled = true;
}
const parameters = new URLSearchParams(location.search);
let ep: Episode | undefined,
  asset = "",
  t = 0,
  playing = false,
  drewMotion = false,
  hold = 0,
  latestMs = 0,
  key = "",
  lastStop = -1,
  touring = false,
  top = false;
let bodyView = false;
let active: AbortController | undefined,
  streaming = false,
  waiting = false,
  cue: DepotEvent | undefined;
const dwell = (e: DepotEvent) => {
  if (ep?.layout.yard)
    return (
      {
        order: 1.4,
        read: 0.65,
        proposal: 1.2,
        decision: 1.1,
        "fork fault": 1.6,
        observation: 1.6,
        violation: 2.4,
        hold: 2,
        delivered: 1,
      }[e.kind] ?? 0
    );
  return (
    {
      order: 2.7,
      read: 2.8,
      proposal: 3.1,
      decision: 3.3,
      "fork fault": 4.2,
      observation: 2.5,
      violation: 3.4,
      rejected: 2.6,
      hold: 2.5,
      delivered: 1.8,
    }[e.kind] ?? 0
  );
};
const review = (e: DepotEvent) => dwell(e) > 0;
const visible = (e: DepotEvent) => e.kind !== "completed";
const beats = (data: Episode) => data.events.filter(visible);
function play(on: boolean) {
  if (!on && playing && stage instanceof Depot) stage.restoreDetail();
  playing = on;
  const replay = !streaming && ep && t >= ep.frames.length - 1;
  put("play", on ? "Ⅱ Pause" : replay ? "↻ Replay" : "▶ Play");
  el("play").setAttribute("aria-label", on ? "Pause" : replay ? "Replay" : "Play");
}
function header() {
  if (!ep) return;
  const planner = ep.controller === "azure" ? "LLM orchestrator" : "Local planner";
  put(
    "source",
    waiting
      ? planner + " is planning…"
      : streaming
        ? "Live · " + planner
        : asset ? "Recorded model run" : ep.outcome ? "Saved run · " + planner : "Stopped",
  );
  el("source").classList.toggle("live", streaming);
  el("stop").hidden = !streaming;
  const link = el<HTMLAnchorElement>("database");
  link.hidden = !asset && !ep.outcome;
  el("cypher-console").hidden = link.hidden;
  link.href = asset
    ? "./episodes/" + asset + ".rl"
    : "/api/episodes/" + ep.id + "/graph";
}
function bookmark() {
  if (!ep) return;
  slider.max = String(ep.frames.length - 1);
  const pin = el("pins");
  pin.replaceChildren();
  const breakdownPin = el("breakdown-pin");
  breakdownPin.hidden = streaming || recoveryTick === undefined;
  if (recoveryTick !== undefined)
    breakdownPin.style.left = (100 * recoveryTick / (ep.frames.length - 1)) + "%";
  if (streaming) return;
  for (const e of beats(ep).filter(review)) {
    const p = document.createElement("i");
    p.style.left = (100 * e.tick) / (ep.frames.length - 1) + "%";
    pin.append(p);
  }
}
function deliveryObstacle(data: Episode, event: DepotEvent, frame: Frame) {
  const facts = event.proof?.state;
  if (!facts) return;
  for (const row of data.events[0]?.proof?.rows ?? []) {
    const prefix = row.order === undefined ? "" : row.order + "/";
    const holder = frame.cargoByBag?.[String(row.order)]?.holder ?? frame.holder;
    if (facts[prefix + "address"] === "unresolved") {
      return {
        title: `${row.coach} loses its route.`,
        reason: `${holder} holds ${row.bag} for ${row.route}. No coach on this train serves that route, so the train must stay.`,
      };
    }
    if (facts[prefix + "hatch"] === "closed" && facts[prefix + "cargo"] === "staged") {
      return {
        title: `${row.bag}’s hatch closes.`,
        reason: `${holder} holds ${row.bag} on the sorting side. The hatch is closed, so the bag cannot reach the train.`,
      };
    }
  }
}

function explain(e: DepotEvent, event: DepotEvent) {
  const data = ep!,
    yard = data.layout.yard,
    rev = event.planGraph?.revision ?? 0;
  const kind = event.kind,
    plan = kind === "proposal",
    reading = kind === "read",
    accepted = kind === "decision";
  const fault = kind === "fork fault" || kind === "violation",
    rejected = kind === "rejected",
    local = data.controller !== "azure";
  const author = local ? "Local planner" : "Orchestrator",
    pendingRevision = event.targetRevision ?? rev;
  const history = data.events.filter((x) => x.seq <= event.seq),
    input = history.filter((x) => x.kind === "read").at(-1);
  const attempts = history.filter((x) => x.kind === "proposal" && x.seq > (input?.seq ?? -1));
  const proposal = attempts.at(-1);
  const ctx = input?.modelInput,
    count = event.planGraph?.nodes.length ?? 0,
    frame = data.frames[Math.floor(t)];
  const obstacle = deliveryObstacle(data, event, frame);
  const signing = event.planGraph?.nodes.find(n => n.op === "manifest" && n.state === "pending");
  const previousFault = history.filter((x) => x.issues?.length).at(-1);
  const holdings = frame.cargoByBag;
  const total = yard?.orders.length ?? 1;
  const aboard = yard
    ? yard.orders.filter((o) => holdings?.[o.id].holder === o.coach).length
    : Number(frame.holder === data.layout.destination);
  const signed = yard
    ? yard.orders.filter((o) => holdings?.[o.id].manifest === "signed").length
    : Number(frame.manifest === "signed");
  const goals = el("goals");
  goals.replaceChildren();
  for (const [txt, met] of [
    [
      yard ? aboard + " / " + total + " bags aboard" : "Bag 47 aboard Coach B",
      aboard === total,
    ],
    [
      yard ? signed + " / " + total + " bills signed" : "Signed waybill",
      signed === total,
    ],
  ] as const) {
    const item = document.createElement("span");
    item.textContent = txt;
    item.title = txt.toLowerCase().includes("bill")
      ? "A waybill is the delivery slip. Signing it is an independent job."
      : "Each bag must reach the coach serving its address.";
    item.classList.toggle("achieved", met);
    goals.append(item);
  }
  put("author", author);
  const role =
    reading || plan
      ? "model"
      : accepted || rejected || kind === "hold"
        ? "verify"
        : kind === "order" || kind === "observation" || fault
          ? "state"
          : "execute";
  for (const element of el("pipeline").querySelectorAll<HTMLElement>(
    "[data-role]",
  )) {
    element.classList.toggle(
      "lit",
      element.dataset.role === role ||
        (reading && element.dataset.role === "state"),
    );
    element.classList.toggle(
      "pass",
      accepted && element.dataset.role === "state",
    );
  }
  const nodeStates = event.planGraph?.nodes ?? [],
    active = nodeStates.filter((n) => n.state === "running");
  let title = e.title,
    reason = e.reason ?? "",
    graphTitle = "Executing the plan",
    evidence = "Recorded state";
  let detail = yard
    ? aboard +
      " bags aboard · " +
      signed +
      " waybills signed · Signal " +
      frame.signal
    : "Bag 47 with " +
      frame.holder +
      " · Waybill " +
      frame.manifest +
      " · Forks " +
      (frame.fork_online ? "online" : "offline");
  if (kind === "order") {
    title = yard ? "One plan for the fleet." : "Which robot can do each job?";
    reason = yard
      ? `Relate links ${Object.keys(data.layout.starts).length} robots to the active orders. Each bag needs a load and a signature before departure.`
      : "The bag starts on the shelf. The train needs the bag aboard and a signed delivery slip before it can leave.";
    graphTitle = "Initial station state";
  } else if (reading) {
    title =
      pendingRevision > 1 ? "Which jobs can still run?" : "Which robots can do each job?";
    graphTitle = pendingRevision > 1 ? "Facts after the fault" : "Eligible robots";
    const opts = ctx?.operators ?? {},
      key = yard ? "47/repair" : "repair";
    if (pendingRevision > 1) {
      reason = obstacle?.reason ??
        "The " + author.toLowerCase() + " reads the failed tool, the available equipment and the jobs that still have valid assignments.";
      const choices = Object.keys(opts[key]?.eligible_and_approach ?? {});
      const issue = previousFault?.issues?.[0];
      detail =
        issue?.fact === "forks"
          ? "Forks " +
            issue.actual +
            " · Eligible repairers: " +
            (choices.join(", ") || "none")
          : (issue?.fact ?? "Recorded state") +
            " · " +
            (issue?.actual ?? "updated");
    } else {
      reason = yard
        ? "One graph read gathers the active orders, their goals and the robots eligible in each bay."
        : "Relate returns which arm can reach the shelf and which courier fits through the hatch with the bag.";
      detail = yard
        ? (ctx?.goal ?? detail)
        : "Holder: " +
          (ctx?.current_holder ?? frame.holder) +
          " · Destination: " +
          (ctx?.destination ?? "") +
          " · Waybill " +
          (ctx?.world.manifest ?? frame.manifest);
    }
    evidence = "What the graph returned";
  } else if (plan) {
    const steps = event.proposal?.steps ?? [],
      edges = steps.reduce((n, s) => n + s.after.length, 0);
    title =
      pendingRevision > 1
        ? "A plan for the remaining jobs."
        : "The " + author.toLowerCase() + " proposes a plan.";
    reason =
      pendingRevision > 1
        ? "The " + author.toLowerCase() + " submits the remaining jobs. The validator checks them against the updated graph."
        : "An arrow means the earlier action must finish first. Loading the bag and signing its delivery slip can happen independently.";
    graphTitle = "Proposed action plan";
    evidence = "What was proposed";
    const automatic = steps.filter((s) => s.actor === "auto").length;
    detail =
      steps.length +
      " proposed actions · " +
      edges +
      " prerequisites · " +
      (automatic
        ? automatic + " assignments for the validator"
        : "Robots selected by the " + author);
    if (!steps.length) {
      title = "The planner requests a hold.";
      reason = obstacle?.reason ?? "The planner found no complete plan with the eligible robots in this graph read.";
      detail = "The validator checks that conclusion against the same action contracts and candidates.";
    }
  } else if (accepted) {
    title =
      rev === 1 ? "Plan approved" : "Revised plan approved";
    const added = event.new?.length ?? 0,
      kept = count - added;
    reason =
      rev === 1
        ? "The validator uses Z3 to check robot abilities and the order of the jobs. Relate stores the accepted assignments."
        : yard
          ? `This revision keeps ${kept} actions and adds ${added}. The train still waits for each bag to be loaded and signed for.`
          : event.new?.includes("repair")
            ? "The mechanic’s driver fits the collar. The new load waits for that repair, and the existing signature action keeps its identity."
            : (e.reason ?? "The surviving actions keep their IDs.");
    graphTitle = "Approved action plan";
    evidence = "Validator approved";
    detail =
      rev === 1
        ? count +
          " stored actions · " +
          (event.planGraph?.edges.length ?? 0) +
          " dependencies · Revision " +
          rev
        : kept +
          " original jobs kept · " +
          added +
          " new actions · Revision " +
          rev;
    if (recoveryTick !== undefined && signing && event.retained?.includes(signing.op)) {
      reason = event.new?.includes("hoist")
        ? "The accepted plan uses the station hoist. The courier can load the bag while " + signing.actor + " signs."
        : "Patch’s hex driver fits the collar. Loading waits for the repair, while " + signing.actor + " can sign.";
      detail = signing.actor + " keeps the signing job. Both revisions include the same action (" + signing.uid + ").";
    }
  } else if (fault || rejected) {
    const probeMismatch = data.scenario.service_kit === "probe" && data.layout.starts.Patch &&
      event.feedback?.counterexample.includes("repair has no eligible body");
    title = rejected
      ? probeMismatch
        ? "This tool cannot repair the fork."
        : "Why did the plan fail?"
      : kind === "fork fault"
        ? "Which jobs does the fork stop?"
        : e.title;
    if (rejected)
      reason = probeMismatch
        ? "The mechanic’s probe fits a test socket. No robot can repair this fork, so the validator asks for another proposal."
        : event.feedback?.counterexample ?? "The validator returns the failed check to the agent for another proposal.";
    graphTitle = rejected ? "Rejected proposal" : "Impact on the stored plan";
    evidence = rejected ? "Why the plan failed" : "Effect on the plan";
    if (previousFault && fault) {
      const impacts = previousFault.proof?.rows ?? [];
      detail =
        impacts.length +
        " jobs affected. " +
        (kind === "fork fault"
          ? "The delivery slip can still be signed."
          : "The " + author.toLowerCase() + " will read the updated conditions.");
      reason =
        yard && kind === "fork fault"
          ? "Jack’s carriage went offline. The marked loads need that carriage, and departure depends on those loads."
          : kind === "fork fault"
            ? "The forklift cannot load the coach. Departure needs that load. The same robot can still sign using its scanner."
            : (e.reason ?? "");
    } else detail = event.feedback?.counterexample ?? event.reason ?? detail;
    if (kind === "violation" && obstacle) {
      title = obstacle.title;
      reason = obstacle.reason;
    }
    if (kind === "fork fault" && recoveryTick !== undefined && signing) {
      reason = "Skim can use the station hoist in both recordings. With the hex driver, Patch can also repair Jack’s forklift. Choose a tool to see which plan the dispatcher accepts.";
      detail = "Loading is blocked. Departure waits. " + signing.actor + " can still sign with the scanner (" + signing.uid + ").";
    }
  } else if (kind === "observation" && event.observation) {
    graphTitle = "Current plan still valid";
    evidence = "Observed change";
    detail = event.observation.fact + " · " + event.observation.before + " → " + event.observation.after;
  } else if (kind === "hold") {
    title = "The train is held.";
    reason = obstacle?.reason ?? reason;
    graphTitle = "Departure blocked";
  } else if (frame.signal === "green") {
    graphTitle = "Goal reached";
    evidence = "Signal green";
    title = "The train can leave.";
    reason = yard
      ? "Every bag is in its addressed coach and every waybill is signed. The shared train can leave."
      : "Bag 47 is aboard Coach B. Its waybill is signed. The departure signal is green.";
  } else if (yard) {
    if (active.length) {
      title =
        active.length > 1
          ? active.length + " jobs under way."
          : active[0].label + ".";
      reason = active
        .map(
          (n) =>
            n.actor +
            " · " +
            n.label.toLowerCase() +
            (n.op.includes("/") ? " " + n.op.split("/")[0] : ""),
        )
        .join("   /   ");
    } else {
      title = "Completed jobs are recorded.";
      reason = "The executor reads the updated graph for the next ready jobs.";
    }
    detail =
      active.length +
      " running · " +
      nodeStates.filter((n) => n.state === "done").length +
      " complete · Signal " +
      frame.signal;
  } else {
    if (["stage", "cross"].includes(e.op ?? "")) {
      title =
        e.op === "stage" ? "Who holds the bag now?" : "The crossing can start.";
      reason =
        e.op === "stage"
          ? "The executor records who holds the bag. The next action can use that fact as soon as the handoff is complete."
          : "The courier has the bag. The executor checks that the hatch is open and starts the crossing.";
    }
    if (kind === "assignment" && e.op === "collect") {
      const r = e.proof?.rows[0];
      if (r) {
        evidence = "Why this robot qualifies";
        detail =
          r.robot +
          " → " +
          r.body +
          " → " +
          r.skill +
          " · " +
          r.reach +
          " cm reach / " +
          r.height +
          " cm shelf";
      }
    } else if (kind === "assignment" && e.op === "repair") {
      const r = e.proof?.rows[0];
      if (r) {
        evidence = "Tool fit";
        detail = r.actor + " → " + r.instrument + " → " + r.port;
      }
    }
  }
  if (kind === "assignment" && !yard) {
    if (e.op === "manifest") {
      const signer = e.actors[0];
      title = "Sign the waybill.";
      reason = signer + " uses its scanner to sign the delivery slip.";
      if (signer === "Jack" && frame.fork_online === false)
        reason += " The scanner still works while the fork is offline.";
    }
    if (e.op === "repair") {
      title = "Repair the fork.";
      reason =
        "The mechanic’s hex driver fits the collar. Loading can resume after the repair.";
    }
    if (e.op === "load") {
      title = "Load the coach.";
      reason =
        "The executor checks the fork and the bag’s holder before the load.";
    }
    if (e.op === "hoist") {
      title = "Use the station lift.";
      reason =
        "The lift accepts the courier’s tray and feeds the destination coach.";
    }
    if (e.op === "depart") {
      title = "Check the departure conditions.";
      reason = "The bag must be aboard and its delivery slip signed.";
    }
  }
  put("line", title);
  put("narration", reason);
  put("graph-title", graphTitle);
  put(
    "revision",
    plan || rejected
      ? `Revision ${pendingRevision} · attempt ${attempts.length}`
      : rev ? "Revision " + rev : "",
  );
  put("evidence-label", evidence);
  put("witness", detail);
  const pattern =
    kind === "order"
      ? "Parcel → ADDRESSED_TO → Route ← SERVES ← Coach"
      : reading
        ? pendingRevision > 1 && previousFault?.issues?.[0]?.fact === "forks"
          ? "Robot → MOUNTS → Instrument → FITS → Interface"
          : "Robot → INSTANCE_OF → Embodiment → HAS_SKILL → Skill"
        : plan
          ? (local ? "Local proposal" : "propose_dag(steps)") + "  ·  op / actor / after"
          : rejected
            ? "Proposal → counterexample → revised proposal"
            : accepted
              ? rev > 1
                ? "PlanRevision → REVISES → PlanRevision"
                : "PlanRevision → INCLUDES → Action → ASSIGNED_TO → Robot"
              : kind === "observation"
                ? "Event → AT_REVISION → PlanRevision"
              : kind === "hold"
                ? "Release train → REQUIRES → current world facts"
                : fault
                  ? "Event → INVALIDATES → Action ← DEPENDS_ON ← Action"
                  : e.op === "stage" || kind === "transfer"
                    ? "Parcel → HELD_BY → current holder"
                    : "Action → DEPENDS_ON → finished prerequisite";
  put("relation", pattern);
  el("drawing").replaceChildren(dispatchDrawing(data, event, frame));
  cueKey = "";
  put("source-title", title);
  put("proof-note", "Event recorded at step " + event.tick + ".");
  put("query", event.proof?.query ?? "");
  put("rows", JSON.stringify(event.proof?.rows ?? [], null, 2));
  const currentDecision = history
    .filter((x) => x.kind === "decision" && x.seq >= (input?.seq ?? -1))
    .at(-1);
  put(
    "raw",
    JSON.stringify(
      {
        [local ? "graph_read" : "read_dispatch_graph"]: ctx,
        [local ? "local_proposal" : "propose_dag"]: proposal?.proposal ?? currentDecision?.proposal,
        accepted_revision: currentDecision?.planGraph?.revision,
        bindings: currentDecision?.bindings,
        feedback: event.feedback,
      },
      null,
      2,
    ),
  );
}
const world = el("world");
const pin = document.createElement("div");
pin.className = "scene-link";
pin.hidden = true;
const point = document.createElement("i"),
  caption = document.createElement("span");
pin.append(point, caption);
world.append(pin);
let cueKey = "",
  linkedTarget = "";
function positionLink() {
  const at = linkedTarget ? stage.anchor(linkedTarget) : undefined;
  pin.hidden =
    !at || at.x < 0.025 || at.x > 0.975 || at.y < 0.035 || at.y > 0.965;
  world.classList.toggle("has-link", !pin.hidden);
  if (!at || pin.hidden) return;
  pin.style.left = at.x * 100 + "%";
  pin.style.top = at.y * 100 + "%";
  pin.classList.toggle("leftwards", at.x > 0.61);
  pin.classList.toggle("below", at.y < 0.17);
}
new ResizeObserver(positionLink).observe(world);
function spotlight(event: DepotEvent, progress: number) {
  if (!ep || bodyView) return;
  const cue = eventLink(ep, event, progress);
  const key =
    event.seq +
    "|" +
    (cue ? [cue.target, cue.caption, cue.selector, cue.alert].join("|") : "");
  if (key === cueKey) return;
  cueKey = key;
  linkedTarget =
    cue && markNode(el("drawing"), cue.selector, cue.alert) ? cue.target : "";
  if (!cue) markNode(el("drawing"));
  pin.classList.toggle("attention", !!cue?.alert);
  point.textContent = cue?.alert ? "!" : "";
  caption.textContent = cue?.caption ?? "";
  positionLink();
}
function seek(n: number) {
  if (!ep?.frames.length) return;
  t = Math.min(Math.max(n, 0), ep.frames.length - 1);
  recovery.hidden = streaming || recoveryTick === undefined || t < recoveryTick;
  slider.value = String(t);
  put("tick", "Step " + Math.floor(t));
  const history = ep.events.filter((e) => e.tick <= t);
  const current = history.filter(visible).at(-1);
  const graphEvent = history.at(-1);
  if (current && graphEvent) {
    const frame = ep.frames[Math.floor(t)];
    const id =
      current.seq +
      "-" +
      graphEvent.seq +
      "-" +
      frame.holder +
      "-" +
      frame.signal +
      "-" +
      (frame.cargoByBag
        ? Object.values(frame.cargoByBag)
            .map((c) => c.holder)
            .join("|")
        : "");
    if (key !== id) {
      key = id;
      cue = current;
      explain(current, graphEvent);
      if (bodyView) showBody();
    }
    spotlight(graphEvent, Math.min(1, t - graphEvent.tick));
  }
  stage.draw(t);
  drewMotion = playing && hold <= 0;
  positionLink();
}
function install(data: Episode, file: string) {
  ep = data;
  asset = file;
  recoveryTick = file === "post" || file === "post-probe"
    ? data.events.find(event => event.kind === "fork fault")?.tick
    : undefined;
  for (const button of toolButtons)
    button.setAttribute("aria-pressed", String(button.value === file));
  key = "";
  cue = undefined;
  t = 0;
  hold = 0;
  lastStop = -1;
  el<HTMLSelectElement>("kit").value = data.scenario.service_kit ?? "driver";
  el<HTMLInputElement>("seed").value = String(data.scenario.seed);
  el<HTMLSelectElement>("fault").value =
    data.scenario.mail_fault ?? (data.scenario.fork_fault ? "forks" : "none");
  const yard = !!data.layout.yard;
  el<HTMLSelectElement>("station").value = data.scenario.fleet ? "custom" : yard ? "yard" : "mail";
  if (data.scenario.fleet) setFleet(data.scenario.fleet);
  const robot = el<HTMLSelectElement>("body-robot");
  const previous = robot.value;
  const names = [...new Set(data.fleetGraph.skills.map(r => r.robot))];
  robot.replaceChildren(...names.map(name => new Option(name, name)));
  robot.value = names.includes(previous) ? previous : names.includes("Jack") ? "Jack" : names[0] ?? "";
  updateRunHints();
  const fleet = Object.keys(data.layout.starts).length;
  put(
    "map-label",
    yard
      ? fleet + " robots · " + data.layout.yard!.orders.length + (data.layout.yard!.orders.length === 1 ? " order" : " orders")
      : fleet +
          " robots · one order" +
          (data.scenario.service_kit === "probe" ? " · inspection probe" : ""),
  );
  el<HTMLButtonElement>("guide-open").disabled = false;
  stage.load(data);
  bookmark();
  header();
  seek(0);
  play(false);
}
function cancel() {
  active?.abort();
  active = new AbortController();
  streaming = false;
  waiting = false;
  play(false);
  put("status", "");
  return active;
}
function jump(name: string | null) {
  if (!ep || !name) return 0;
  if (name === "rejected" || name === "retry") {
    const rejected = ep.events.find((event) => event.kind === "rejected");
    if (!rejected || name === "rejected") return rejected?.tick ?? 0;
    return (
      ep.events.find(
        (event) => event.seq > rejected.seq && event.kind === "proposal",
      )?.tick ?? rejected.tick
    );
  }
  if (name === "fault")
    return (
      (ep.events.find((e) => ["fork fault", "violation", "observation"].includes(e.kind))
        ?.tick ?? 0) + 0.6
    );
  if (name === "replan")
    return (
      ep.events.find(
        (e) => e.kind === "decision" && e.planGraph?.revision === 2,
      )?.tick ?? 0
    );
  if (["read", "proposal", "reread", "redraft"].includes(name)) {
    const phase =
      name === "reread" ? "read" : name === "redraft" ? "proposal" : name;
    return (
      ep.events.find(
        (e) =>
          e.kind === phase &&
          (e.targetRevision ?? 1) ===
            (name === "reread" || name === "redraft" ? 2 : 1),
      )?.tick ?? 0
    );
  }
  if (name === "plan")
    return ep.events.find((e) => e.kind === "decision")?.tick ?? 0;
  return Number.isFinite(Number(name)) ? Number(name) : 0;
}
async function presentSetup(data: Episode, show: () => void) {
  const changedMap = ep && !!ep.layout.yard !== !!data.layout.yard;
  if (changedMap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (document.startViewTransition) {
      const transition = document.startViewTransition(show);
      await transition.finished;
    } else {
      show();
      await el("spread").animate(
        [
          { opacity: 0.2, transform: "scale(1.025)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 500 },
      ).finished;
    }
  } else show();
}
async function openReplay(source: "reel" | "run", id: string, at: string | null = null, autoplay = false) {
  const token = cancel();
  try {
    let data = source === "reel" && id === asset ? ep : undefined;
    if (!data) {
      const base = source === "run" ? "/api/episodes/" : "/api/recordings/";
      const url = replaySite ? "./episodes/" + encodeURIComponent(id) + ".json" : base + encodeURIComponent(id);
      const response = await fetch(url, { signal: token.signal, cache: "no-cache" });
      if (!response.ok) throw Error(source === "run"
        ? "This run could not be opened on this station. Choose a recording or start a new run in Run options."
        : "The recorded episode could not be opened.");
      data = await response.json() as Episode;
    }
    if (active !== token) return;
    const show = () => {
      if (token !== active) return;
      if (ep !== data) install(data, source === "reel" ? id : "");
      hold = 0;
      lastStop = -1;
      if (autoplay && bodyView) graphView(false);
      seek(jump(at));
      play(autoplay);
    };
    await presentSetup(data, show);
    if (token !== active) return;
    const url = new URLSearchParams({ [source]: id });
    if (at) url.set("at", at);
    history.replaceState(null, "", "?" + url);
  } catch (e) {
    if (token === active) {
      if (!ep) {
        put("source", "Run unavailable");
        put("line", "Choose a dispatch.");
        put("narration", "Run options includes the three recorded experiments and settings for a new one.");
      }
      put("status", (e as Error).message);
    }
  }
}
for (const button of toolButtons) {
  button.onclick = () => {
    touring = false;
    guide.finish();
    void openReplay("reel", button.value, "fault", true);
  };
}
el("breakdown-pin").onclick = () => {
  touring = false;
  void openReplay("reel", asset, "fault");
};
type Packet =
  | ({ type: "init" } & Episode)
  | { type: "thinking"; tick: number }
  | { type: "update"; frames: Frame[]; events: DepotEvent[] }
  | { type: "complete"; episode: Episode }
  | { type: "error"; message: string };
async function live() {
  guide.finish();
  const token = cancel(),
    fault = el<HTMLSelectElement>("fault").value,
    kit = el<HTMLSelectElement>("kit"),
    setup = el<HTMLSelectElement>("station").value;
  project.close();
  streaming = true;
  recovery.hidden = true;
  bookmark();
  header();
  put("status", "Opening a new Relate store…");
  let initialized = false,
    completed = false;
  try {
    const response = await fetch(
      "/api/live?pace=0.34&controller=" +
        el<HTMLSelectElement>("controller").value,
      {
        method: "POST",
        signal: token.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mission: setup === "custom" ? "yard" : setup,
          ...(setup === "custom" ? {fleet: readFleet()} : {}),
          seed: Number(el<HTMLInputElement>("seed").value),
          service_kit: kit.value,
          mail_fault: fault === "none" ? null : fault,
          fork_fault: false,
          jam: true,
          parcel_cm: 18,
        }),
      },
    );
    if (!response.ok && response.headers.get("content-type")?.includes("application/json")) {
      const {detail} = await response.json();
      throw Error(typeof detail === "string" ? detail : "The station could not start this setup. Check the fleet and map seed.");
    }
    if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("ndjson"))
      throw Error("Fresh runs require the local Moonmail server.");
    const accept = async (p: Packet) => {
      if (active !== token) return;
      if (p.type === "error") throw Error(p.message);
      if (p.type === "init") {
        await presentSetup(p, () => {
          if (active !== token) return;
          initialized = true;
          install({ ...p, outcome: "" }, "");
          put("status", "");
          holdHere();
          play(true);
          history.replaceState(null, "", location.pathname);
        });
      } else if (p.type === "thinking") {
        waiting = true;
        header();
      } else if (p.type === "update" && ep) {
        if (p.events.length) waiting = false;
        ep.frames.push(...p.frames);
        ep.events.push(...p.events);
        slider.max = String(ep.frames.length - 1);
        header();
        seek(t);
      } else if (p.type === "complete" && ep) {
        completed = true;
        streaming = false;
        waiting = false;
        ep.frames = p.episode.frames;
        ep.events = p.episode.events;
        ep.outcome = p.episode.outcome;
        history.replaceState(null, "", "?" + new URLSearchParams({ run: ep.id }));
        header();
        bookmark();
        seek(t);
      }
    };
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let tail = "";
    try {
      for (;;) {
        const c = await reader.read();
        if (c.done) break;
        const lines = (tail + c.value).split("\n");
        tail = lines.pop()!;
        for (const line of lines)
          if (line.trim()) await accept(JSON.parse(line));
      }
      if (tail.trim()) await accept(JSON.parse(tail));
    } finally {
      reader.releaseLock();
    }
    if (!completed) throw Error("The run ended before the final commit.");
  } catch (e) {
    if (token === active) {
      streaming = false;
      waiting = false;
      header();
      play(false);
      put("status", (e as Error).message);
      if (initialized) put("source", "Live interrupted");
      else if (ep) { bookmark(); seek(t); }
    }
  }
}
function holdHere() {
  if (cue && review(cue) && cue.seq !== lastStop) {
    hold = dwell(cue);
    drewMotion = false;
    if (stage instanceof Depot) stage.restoreDetail();
    lastStop = cue.seq;
  }
}
el("play").onclick = () => {
  if (!ep) return;
  if (playing) {
    play(false);
    return;
  }
  if (!streaming && t >= ep.frames.length - 1) {
    seek(0);
    lastStop = -1;
  }
  if (!replaySite && asset === "post" && (recoveryTick === undefined || t < recoveryTick))
    touring = true;
  holdHere();
  play(true);
};
el("next").onclick = () => {
  if (!ep) return;
  play(false);
  hold = 0;
  const next = beats(ep).find((e) => e.tick > t + 0.01);
  seek(
    next
      ? next.tick + (next.kind === "fork fault" ? 0.45 : 0)
      : ep.frames.length - 1,
  );
  play(false);
};
slider.oninput = () => {
  play(false);
  hold = 0;
  lastStop = -1;
  seek(Number(slider.value));
  play(false);
};
function fillTable(table: HTMLTableElement, records: Record<string, unknown>[]) {
  table.replaceChildren();
  if (!records.length) return;
  const keys = Object.keys(records[0]);
  const header = table.createTHead().insertRow();
  for (const key of keys) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = key.replaceAll("_", " ");
    header.append(cell);
  }
  const body = table.createTBody();
  for (const record of records) {
    const row = body.insertRow();
    for (const key of keys) {
      const value = record[key];
      row.insertCell().textContent = typeof value === "string" ? value : JSON.stringify(value);
    }
  }
}
function graphEndpoint() {
  return asset ? "/api/recordings/" + asset : "/api/episodes/" + ep!.id;
}
type GraphRequest = { question: string } | { statement: string };
type GraphRows = { rows: Record<string, unknown>[]; truncated?: boolean };
type EvidenceRows = GraphRows & { database: string; query: string; bindings: Record<string, number>; event_tick: number | null; equipment_notes?: Record<string, string> };
async function readGraph<Result extends GraphRows>(request: GraphRequest, tick: number): Promise<Result> {
  if (replaySite) {
    const worker = new Worker(new URL("./replay-worker.js", document.baseURI), { type: "module" });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<Result>((resolve, reject) => {
        timer = setTimeout(() => reject(Error("The graph took too long to answer. Try a more specific query.")), 30000);
        worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data);
        worker.onerror = () => reject(Error("The browser could not open the Relate graph."));
        worker.postMessage({ ...request, reel: asset, tick });
      });
    } finally {
      clearTimeout(timer);
      worker.terminate();
    }
  }
  const base = graphEndpoint();
  const response = "question" in request
    ? await fetch(base + "/evidence/" + request.question + "?tick=" + tick, { cache: "no-store" })
    : await fetch(base + "/query", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statement: request.statement, tick }) });
  const result = await response.json();
  if (!response.ok) throw Error(typeof result.detail === "string" ? result.detail : "The graph could not be read.");
  return result;
}
let queryRequest = 0;
let customRequest = 0;
el("cypher-run").onclick = async () => {
  if (!ep || (!asset && !ep.outcome)) return;
  const request = ++customRequest;
  const table = el<HTMLTableElement>("cypher-rows");
  table.replaceChildren();
  put("cypher-status", "Reading the completed file…");
  try {
    const result = await readGraph<GraphRows>({ statement: el<HTMLTextAreaElement>("cypher-text").value }, Math.floor(t));
    if (request !== customRequest) return;
    fillTable(table, result.rows);
    put("cypher-status", result.truncated ? "Showing the first 100 rows." : result.rows.length + (result.rows.length === 1 ? " row." : " rows."));
  } catch (error) {
    if (request === customRequest) put("cypher-status", (error as Error).message);
  }
};
async function inspectStore() {
  const request = ++queryRequest;
  if (!ep) return;
  const tick = Math.floor(t);
  put("inspect-step", "Paused at step " + tick);
  const table = el<HTMLTableElement>("store-rows");
  table.replaceChildren();
  put("store-query", "");
  put("store-status", "Reading the Relate database…");
  try {
    const question = el<HTMLSelectElement>("store-question").value;
    const result = await readGraph<EvidenceRows>({ question }, tick);
    if (request !== queryRequest) return;
    put("store-query", result.query + (Object.keys(result.bindings).length ? "\n\nParameters  " + JSON.stringify(result.bindings) : ""));
    const at = result.event_tick == null ? "" : " · " + (question === "candidates" ? "planning read" : "graph commit") + " at step " + result.event_tick;
    put("store-status", result.rows.length ? result.rows.length + (result.rows.length === 1 ? " row" : " rows") + " from " + result.database + at : "No matching rows by step " + tick + ".");
    const rows = question === "candidates" ? result.rows.map(row => ({
      action: row.operation,
      eligible_robots: row.candidates,
      missing_preconditions: row.unmet_at_read === "All guards met" ? "None" : row.unmet_at_read,
      ...((result.equipment_notes || typeof row.loading_equipment === "string") && {
        equipment: result.equipment_notes?.[String(row.operation)] ?? row.loading_equipment ?? "—",
      }),
    })) : result.rows;
    fillTable(table, rows);
  } catch (error) {
    if (request === queryRequest) put("store-status", (error as Error).message);
  }
}
el("store-question").onchange = () => void inspectStore();
function showBody() {
  if (!ep) return;
  const who = el<HTMLSelectElement>("body-robot").value;
  const {svg,note} = drawEmbodiment(ep.fleetGraph, who, ep.frames[Math.floor(t)]);
  el("body-drawing").replaceChildren(svg);
  put("body-note", note);
  linkedTarget = who;
  pin.classList.remove("attention");
  point.textContent = "";
  caption.textContent = who;
  positionLink();
}
function graphView(bodies: boolean) {
  bodyView = bodies;
  el("body-graph").hidden = !bodies;
  el("graph").hidden = bodies;
  el("plan-tab").setAttribute("aria-pressed", String(!bodies));
  el("body-tab").setAttribute("aria-pressed", String(bodies));
  if (bodies) { play(false); showBody(); }
  else { cueKey = ""; seek(t); }
}
el("body-robot").onchange = showBody;
el("body-tab").onclick = () => graphView(true);
el("plan-tab").onclick = () => graphView(false);
el("proof").onclick = () => {
  play(false);
  sources.showModal();
  sources.scrollTop = 0;
  el("store-question").focus({preventScroll: true});
  ++customRequest;
  el<HTMLDetailsElement>("cypher-console").open = false;
  el("cypher-console").hidden = !asset && !ep?.outcome;
  put("cypher-status", "");
  el("cypher-rows").replaceChildren();
  const selected = cue;
  const inspectionContext = el("inspection-context");
  const comparison = recoveryTick !== undefined && t >= recoveryTick;
  const rejectedRepair = comparison && selected?.kind === "rejected";
  const acceptedRecovery = comparison && selected?.kind === "decision" && selected.planGraph?.revision === 2;
  inspectionContext.hidden = !(rejectedRepair || acceptedRecovery || (comparison && selected?.kind === "fork fault"));
  inspectionContext.textContent = el(rejectedRepair ? "narration" : "witness").textContent;
  const heldAfterFault = selected?.kind === "hold" &&
    ep?.events.some(e => e.seq < selected.seq && e.issues?.length);
  el<HTMLSelectElement>("store-question").value = bodyView ? "bodies" : rejectedRepair ? "tools" : acceptedRecovery ? "actions" : selected?.kind === "delivered"
    ? "departure"
    : selected?.issues?.length || selected?.kind === "fork fault" || heldAfterFault
      ? "fault"
      : selected?.kind === "read" || selected?.kind === "hold" ? "candidates" : "facts";
  void inspectStore();
};
function updateRunHints() {
  const station = el<HTMLSelectElement>("station").selectedOptions[0];
  const custom = station.value === "custom";
  const fleet = readFleet();
  el("fleet-fields").hidden = !custom;
  const kit = el<HTMLSelectElement>("kit");
  kit.querySelector<HTMLOptionElement>('[value="off"]')!.textContent = custom ? "No tool mounted" : "No mechanic";
  kit.disabled = custom && fleet.mechanics === 0;
  if (kit.disabled) kit.value = "off";
  const condition = el<HTMLSelectElement>("fault");
  const slip = condition.querySelector<HTMLOptionElement>('[value="forks"]')!;
  slip.disabled = custom && fleet.forklifts === 0;
  if (slip.disabled && condition.value === "forks") condition.value = "none";
  put("fleet-summary", (fleet.pickers + fleet.couriers + fleet.forklifts + fleet.mechanics) + " robots · " + fleet.orders + (fleet.orders === 1 ? " active bay" : " active bays"));
  const fault = el<HTMLSelectElement>("fault").selectedOptions[0];
  put("seed-hint", station?.dataset.seedHint ?? "");
  put("fault-hint", fault?.dataset.hint ?? "");
}
setFleet();
el("fleet-fields").onchange = (e) => {
  if ((e.target as HTMLElement).id === "fleet-orders") resizeBays();
  updateRunHints();
};
el("station").onchange = updateRunHints;
el("fault").onchange = updateRunHints;
function runPane(recordings: boolean) {
  el("recordings-pane").hidden = !recordings;
  el("new-run-pane").hidden = recordings;
  el("recordings-tab").setAttribute("aria-pressed", String(recordings));
  el("new-run-tab").setAttribute("aria-pressed", String(!recordings));
}
el("new-run-tab").onclick = () => runPane(false);
el("recordings-tab").onclick = () => runPane(true);
el("options").onclick = () => {
  play(false);
  runPane(false);
  updateRunHints();
  project.showModal();
  project.scrollTop = 0;
};
el("guide-open").onclick = () => {
  play(false);
  guide.start();
};
document
  .querySelectorAll<HTMLButtonElement>("dialog .close")
  .forEach((b) => (b.onclick = () => b.closest("dialog")!.close()));
document.querySelectorAll<HTMLButtonElement>("[data-reel]").forEach(
  (b) =>
    (b.onclick = () => {
      project.close();
      touring = false;
      void openReplay("reel", b.dataset.reel!);
    }),
);
el("map").onclick = () => {
  top = !top;
  stage.view(top);
  put("map", top ? "Follow camera" : "Overhead camera");
  project.close();
  seek(t);
};
el("launch").onsubmit = (e) => {
  e.preventDefault();
  void live();
};
el("stop").onclick = () => {
  cancel();
  header();
  project.close();
  put("status", "Live run stopped.");
};
document.addEventListener("keydown", (e) => {
  if (
    project.open || guide.active ||
    sources.open ||
    ["INPUT", "SELECT", "BUTTON"].includes((e.target as HTMLElement).tagName)
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    el("play").click();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    el("next").click();
  }
});
function animate(ms: number) {
  if (playing && drewMotion && stage instanceof Depot)
    stage.noteMovingFrame(ms - latestMs);
  drewMotion = false;
  const dt = Math.min(0.32, (ms - latestMs) / 1000);
  latestMs = ms;
  if (playing && ep) {
    if (hold > 0) {
      hold = Math.max(0, hold - dt);
      if (cue) {
        const fraction = 1 - hold / dwell(cue);
        if (cue.kind === "fork fault") {
          const approachingChoice = cue.tick === recoveryTick && t < cue.tick + 0.6;
          const snapped = approachingChoice ? Math.min(0.6, fraction * 3.6)
            : fraction < 0.03
              ? 0
              : fraction < 0.065
                ? 0.18
                : fraction < 0.13
                  ? 0.37
                  : 0.6;
          if (t < cue.tick + snapped) seek(cue.tick + snapped);
          if (approachingChoice && snapped >= 0.6) {
            hold = 0;
            play(false);
          }
        }
        if (
          cue.kind === "read" &&
          cue.targetRevision === 1 &&
          !ep.layout.yard
        ) {
          const cameraStep = Math.min(0.44, Math.floor(fraction * 20) / 20);
          if (t < cue.tick + cameraStep) seek(cue.tick + cameraStep);
        }
        spotlight(cue, fraction);
      }
    } else if (t < ep.frames.length - 1) {
      const stop = beats(ep).find(
        (e) => review(e) && e.tick > t + 0.00001 && e.seq !== lastStop,
      );
      const future = t + dt * (ep.layout.yard ? 6.4 : 2.65);
      if (stop && future >= stop.tick) {
        seek(stop.tick);
        holdHere();
      } else seek(future);
    } else if (!streaming) {
      play(false);
      if (touring && asset === "post") {
        touring = false;
        void openReplay("reel", "yard").then(() => {
          if (asset === "yard") {
            holdHere();
            play(true);
          }
        });
      }
    }
  }
  requestAnimationFrame(animate);
}
async function start() {
  const run = parameters.get("run"), reel = parameters.get("reel");
  if (replaySite) {
    el("guide-open").hidden = true;
    el("options").hidden = true;
    const fullStation = el<HTMLAnchorElement>("narrated");
    fullStation.href = "https://github.com/ValerioBelcamino/Moonmail#run-it";
    fullStation.textContent = "Local setup instructions";
    await openReplay("reel", reel === "post-probe" ? reel : "post", parameters.get("at") ?? "fault");
    return;
  }
  if (run !== null) await openReplay("run", run, parameters.get("at"));
  else {
    const name = reel === "yard" ? "yard" : reel === "post-probe" || reel === "probe" ? "post-probe" : "post";
    await openReplay("reel", name, parameters.get("at"));
  }
  if (ep && !project.open && !sources.open && !playing && !guide.active)
    guide.offer(parameters);
  try {
    const r = await fetch("/api/live");
    if (r.ok) {
      const { controllers } = await r.json();
      const model = el<HTMLSelectElement>("controller").querySelector<HTMLOptionElement>('[value="azure"]')!;
      model.disabled = !Array.isArray(controllers) || !controllers.includes("azure");
    }
  } catch {
    /* The initial recording reports its own loading error. */
  }
}
void start();
requestAnimationFrame(animate);
