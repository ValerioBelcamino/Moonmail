"""Public execution entry points for the small station and the multi-bay yard."""

import json
import os
import shutil
import tempfile
from pathlib import Path
from uuid import uuid4

import relate

from .depot import Scenario, layout, transaction
from .mail_episode import MailRun
from .mail_store import READY, seed_mail
from .recordings import fleet_graph, live_checkpoint_lock
from .yard import YardRun, seed_yard, yard_layout


def episode_steps(
    scenario: Scenario,
    root: Path,
    controller="deterministic",
    env_file=None,
    *,
    live_inspection=False,
):
    """Stream committed graph events and motion, then publish the finished run."""
    if controller not in {"deterministic", "azure"}:
        raise ValueError("Unknown controller")
    root.mkdir(exist_ok=True, parents=True)
    run_id = uuid4().hex
    folder = Path(tempfile.mkdtemp(prefix=".building-", dir=root))
    published = root / f".live-{run_id}.rl"
    try:
        yard = scenario.mission == "yard"
        scene = (
            yard_layout(scenario)
            if yard
            else layout(scenario.seed, scenario.service_kit)
        )
        database = folder / "episode.rl"
        db = relate.connect(str(database))
        try:
            if yard:
                seed_yard(db, scene, scenario)
                run = YardRun(db, scene, controller, env_file)
            else:
                seed_mail(db, scene, scenario.parcel_cm, scenario.jam)
                run = MailRun(db, scene, controller, env_file)
            crew = "Four" if len(run.positions) == 4 else "Three"
            run.event(
                "order",
                "One train for the active orders"
                if yard
                else "The Northport night post",
                run.world.goal
                if yard
                else f"{crew} robots share one order. Bag 47 must reach the coach serving Northport, and the train needs a signed waybill before it can leave.",
                query=run.address_query,
                params={},
            )
            sent_events = sent_frames = 0

            def delta(*, publish=True):
                nonlocal sent_events, sent_frames, db
                data = {
                    "events": run.events[sent_events:],
                    "frames": run.frames[sent_frames:],
                }
                if live_inspection and publish and data["events"]:
                    # Packets end at committed events. Closing releases the native file lock before copying.
                    db.close()
                    snapshot_file = folder / "inspection.tmp"
                    shutil.copyfile(database, snapshot_file)
                    with live_checkpoint_lock:
                        os.replace(snapshot_file, published)
                    run.db = db = relate.connect(str(database))
                sent_events = len(run.events)
                sent_frames = len(run.frames)
                return data

            def stream_updates(steps):
                """Publish each committed change and return the operation’s result."""
                while True:
                    try:
                        next(steps)
                    except StopIteration as finished:
                        yield {"type": "update", **delta()}
                        return finished.value
                    yield {"type": "update", **delta()}

            header = {
                "version": 1,
                "id": run_id,
                "layout": scene,
                "scenario": scenario.model_dump(),
                "controller": controller,
                "fleetGraph": fleet_graph(db),
            }
            yield {"type": "init", **header, **delta()}
            fault = scenario.mail_fault or ("forks" if scenario.fork_fault else None)
            fault_trigger = "stage" if fault == "hatch" else "cross"
            if yard:
                fault_trigger = "47/" + fault_trigger
            replan = True
            while run.world.facts["signal"] != "green":
                if replan:
                    yield {"type": "thinking", "tick": len(run.frames) - 1}
                    feasible = yield from stream_updates(run.plan_steps())
                    if not feasible:
                        break
                with transaction(db):
                    replan = run.check()
                if replan:
                    yield {"type": "update", **delta()}
                    continue
                ready = db.execute(READY, {"rev": run.rev}).fetchall()
                if not ready:
                    raise RuntimeError("Verified plan has no ready action")
                executed = yield from stream_updates(run.execute_wave(ready))
                replan = not executed
                if fault and executed and fault_trigger in run.last_wave:
                    replan = run.observe(fault)
                    fault = None
                    yield {"type": "update", **delta()}
            outcome = "delivered" if run.world.facts["signal"] == "green" else "blocked"
            if outcome == "delivered":
                for _ in range(7):
                    run.frame()
                run.event(
                    "delivered",
                    "The junction train departs" if yard else "The night post departs",
                    "Every bag is aboard its addressed coach and every waybill is signed. The shared signal is green."
                    if yard
                    else "Bag 47 is aboard Coach B. Waybill 47 is signed. Both branches are complete.",
                )
            episode = {
                **header,
                "outcome": outcome,
                "frames": run.frames,
                "events": run.events,
            }
            last = delta(publish=False)
            db.flush()
        finally:
            db.close()
        (folder / "episode.json").write_text(
            json.dumps(episode, separators=(",", ":")) + "\n", encoding="utf-8"
        )
        os.rename(folder, root / run_id)
    except BaseException:
        shutil.rmtree(folder, ignore_errors=True)
        raise
    finally:
        if live_inspection:
            with live_checkpoint_lock:
                published.unlink(missing_ok=True)
    yield {"type": "update", **last}
    yield {"type": "complete", "episode": episode}


def run_episode(
    scenario: Scenario, root: Path, controller="deterministic", env_file=None
):
    for packet in episode_steps(scenario, root, controller, env_file):
        if packet["type"] == "complete":
            return packet["episode"]
    raise RuntimeError("Episode ended before completion")
