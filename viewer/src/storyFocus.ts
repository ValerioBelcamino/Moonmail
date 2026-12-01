import type { DepotEvent, Episode } from "./types";

interface SceneLink {
  target: string;
  caption: string;
  selector: string;
  alert?: boolean;
}

const role: Record<string, string> = {
  Wick: "picker",
  Skim: "courier",
  Jack: "forklift",
  Patch: "mechanic",
};

export function eventLink(
  ep: Episode,
  e: DepotEvent,
  p: number,
): SceneLink | undefined {
  const yard = ep.layout.yard;
  const op = (name: string) => `[data-op="${name}"]`;
  const orderOp = (name: string) =>
    op(yard && name !== "depart" ? "47/" + name : name);
  const link = (
    target: string,
    caption: string,
    selector: string,
    alert = false,
  ) => ({ target, caption, selector, alert });
  if (e.kind === "order" && !yard) {
    if (p < 0.42) return link("Bag", "Bag on the shelf", op("bag"));
    if (p < 0.72) return link("Socket", "Destination coach", op("goal"));
    return link("Waybill", "Delivery slip", op("bill"));
  }
  if (e.kind === "read") {
    if (e.targetRevision === 1 && e.modelInput) {
      if (!yard && p < 0.34) return link("Bag", "Current holder", op("holder"));
      const job = p < (yard ? 0.5 : 0.69) ? "collect" : "cross";
      const id = yard ? yard.orders[0].id + "/" + job : job;
      const [actor] = Object.keys(e.modelInput.operators[id]?.eligible_and_approach ?? {});
      if (actor) {
        const node = !yard && job === "collect" ? "pick" : id;
        return link(actor, actor + (job === "collect" ? " · shelf pickup" : " · hatch crossing"), op(node));
      }
      return;
    }
    const tool = e.modelInput?.instrument_interfaces.find(row =>
      row.patient === "Jack" || (!yard && row.patient === undefined));
    if (
      e.targetRevision === 2 &&
      e.modelInput?.world.forks === "offline" &&
      e.modelInput?.operators[yard ? "47/repair" : "repair"] &&
      tool
    )
      return link(
        tool.robot,
        tool.robot + " · " + tool.instrument,
        op("tool"),
        tool.fits !== tool.needs,
      );
  }
  if (e.kind === "fork fault") {
    if (p < 0.53)
      return link(
        "Fork",
        "Jack · broken fork",
        yard ? orderOp("load") : ".guard",
        true,
      );
    if (p < 0.78) return link("Fork", "Loading blocked", orderOp("load"), true);
    if (p < 0.95) return link("Fork", "Departure waits", op("depart"), true);
    const sign = e.planGraph?.nodes.find(n => n.op === (yard ? "47/manifest" : "manifest"));
    if (sign) return link(sign.actor, sign.actor + " · signing unaffected", orderOp("manifest"));
  }
  if (
    e.kind === "rejected" &&
    ep.layout.starts.Patch && e.feedback?.counterexample.toLowerCase().includes("repair has no eligible body")
  )
    return link("Patch", "Tool cannot repair", orderOp("repair"), true);
  if (e.kind === "decision" || e.kind === "proposal") {
    const revised = (e.targetRevision ?? e.planGraph?.revision ?? 1) > 1;
    const ops = e.proposal?.steps.map((s) => s.op) ?? e.new ?? [];
    if (revised && ops.some((o) => o.endsWith("repair"))) {
      const actor = e.bindings?.[yard ? "47/repair" : "repair"] ?? e.proposal?.steps.find(s => s.op.endsWith("repair"))?.actor;
      if (actor && actor !== "auto" && actor in ep.layout.starts) {
        const mount = ep.fleetGraph.mounts.find(row => row.robot === actor && row.fits);
        return link(actor, actor + " · " + (mount?.mounted ?? "repair"), orderOp("repair"));
      }
    }
    if (revised && ops.some((o) => o.endsWith("hoist")))
      return link("Mail lift", "Station lift", orderOp("hoist"));
    if (!revised && !yard)
      return p < 0.4
        ? link("Wick", "Wick · pickup", op("collect"))
        : p < 0.73
          ? link("Waybill", "Independent signature", op("manifest"))
          : link("Socket", "Both jobs must finish", op("depart"));
  }
  const nodes = e.planGraph?.nodes ?? [];
  const current = nodes.find(n => n.uid === e.uid || e.active?.includes(n.uid))
    ?? nodes.find(n => e.op ? n.op === e.op : n.state === "running");
  if (current) {
    const action = current.op.split("/").at(-1);
    const frame = ep.frames[e.tick];
    if (action === "depart")
      return link("Socket", frame.signal === "green" ? "Train released" : "Checking departure", op(current.op));
    if (action === "stage" && e.kind === "completed") {
      const holder = frame.cargoByBag?.[current.op.split("/")[0]]?.holder ?? frame.holder;
      if (holder in ep.layout.starts) return link(holder, holder + " holds the bag", op(current.op));
    }
    if (action === "hoist")
      return link("Mail lift", "Station lift", op(current.op));
    if (current.actor && current.actor in (yard?.bodies ?? ep.layout.starts))
      return link(
        current.actor,
        current.actor +
          " · " +
          (role[yard?.bodies[current.actor] ?? current.actor] ?? current.label),
        op(current.op),
      );
  }
  if (e.kind === "hold")
    return link("Socket", "Train held", op("depart"), true);
  if (e.kind === "delivered")
    return link("Socket", "Train released", op("depart"));
}

const ns = "http://www.w3.org/2000/svg";
export function markNode(
  drawing: HTMLElement,
  selector?: string,
  alert = false,
) {
  for (const old of drawing.querySelectorAll(".paired"))
    old.classList.remove("paired", "attention");
  drawing.querySelector(".paired-mark")?.remove();
  if (!selector) return false;
  const group = drawing.querySelector(selector);
  const plate = group?.querySelector<SVGRectElement>("rect.plate");
  if (!group || !plate) return false;
  group.classList.add("paired");
  if (alert) group.classList.add("attention");
  const pin = document.createElementNS(ns, "g");
  pin.setAttribute("class", "paired-mark");
  pin.setAttribute(
    "transform",
    `translate(${plate.x.baseVal.value + plate.width.baseVal.value - 4} ${plate.y.baseVal.value + 2})`,
  );
  pin.setAttribute("aria-hidden", "true");
  const ring = document.createElementNS(ns, "circle");
  ring.setAttribute("r", "7");
  const sign = document.createElementNS(ns, alert ? "text" : "circle");
  if (alert) {
    sign.setAttribute("y", "3.5");
    sign.setAttribute("text-anchor", "middle");
    sign.textContent = "!";
  } else sign.setAttribute("r", "2.5");
  pin.append(ring, sign);
  group.append(pin);
  return true;
}
