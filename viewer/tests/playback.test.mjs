import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let vite;
before(async () => {
  vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, watch: null },
  });
});
after(() => vite.close());

test("the playhead stays on the shared track until the fault, then follows the chosen recovery", async () => {
  const { trackHeight } = await vite.ssrLoadModule("/src/timeline.ts");
  const fork = 40;
  for (const lane of [25, 75]) {
    assert.equal(trackHeight(0, fork, lane), 50);
    assert.equal(trackHeight(fork, fork, lane), 50);
    assert.equal(trackHeight(46, fork, lane), (50 + lane) / 2);
    assert.equal(trackHeight(100, fork, lane), lane);
  }
});

test("a mechanic can drive in a custom fleet with no forklift", async () => {
  const { StationDrive } = await vite.ssrLoadModule("/src/drive.ts");
  const drive = new StationDrive({
    layout: {
      starts: { Patch: [2, 1] },
      yard: { orders: [{ id: "47" }], bodies: { Patch: "Patch" } },
    },
    events: [],
    frames: [
      { tick: 0, robots: { Patch: [2, 1] } },
      { tick: 1, robots: { Patch: [2, 2] } },
    ],
  });
  const pose = drive.sample("Patch", 1);
  assert.deepEqual([pose.x, pose.z, pose.distance], [2, 2, 1]);
});

test("a completed handoff highlights that bag’s courier during concurrent work", async () => {
  const { eventLink } = await vite.ssrLoadModule("/src/storyFocus.ts");
  const episode = {
    layout: { starts: { Skim: [9, 2], Dash: [9, 6] }, yard: {} },
    frames: [{ holder: "Skim", cargoByBag: { "52": { holder: "Dash" } } }],
  };
  const event = {
    kind: "completed", tick: 0, active: ["1/52/stage"],
    planGraph: { nodes: [
      { uid: "1/47/cross", op: "47/cross", state: "running", actor: "Skim" },
      { uid: "1/52/stage", op: "52/stage", state: "done", actor: "Pip" },
    ] },
  };
  const cue = eventLink(episode, event, 0);
  assert.equal(cue.target, "Dash");
  assert.equal(cue.selector, '[data-op="52/stage"]');
});

test("an empty candidate list never highlights a courier as able to cross", async () => {
  const { eventLink } = await vite.ssrLoadModule("/src/storyFocus.ts");
  const read = {
    kind: "read", targetRevision: 1,
    modelInput: { operators: { cross: { eligible_and_approach: {} } } },
  };
  assert.equal(eventLink({ layout: {} }, read, 1), undefined);
});
