# Moonmail

**A railway dispatch agent that reads a fleet’s abilities from Relate, proposes a plan, and revises it when equipment fails.**

## What it does

Four robots must deliver a mailbag and sign its slip before a train can leave. Only Jack has the chassis and working carriage needed to lift the tray with a forklift. At the start, either Jack or Patch, the mechanic, can sign. When that carriage slips, the dispatcher needs to know which work is blocked and which assignment it can keep.

Moonmail stores the depot, robot bodies, tools and execution history in one embedded Relate file per run. The language model proposes the remaining jobs and their dependencies together. A validator checks the draft and the yard runs compatible jobs in parallel. When a carriage fails, the graph tells the model which assignments survive, which mechanic can repair it and which bags can still reach their coaches by hoist. A fleet operator can inspect the revised plan and trace a change back to the fault.

## What to look for

In the film, the fault blocks loading and delays departure. Jack keeps the signing job. Both plan revisions point to that same action in Relate. In the larger depot, five jobs start together. For three bags, departure waits for three loads and three signatures. The station hoist reaches Coach B in both interactive recordings. With a hex driver, Patch repairs Jack. With an inspection probe, the dispatcher sends Skim to the hoist.

Across 20 checkpoints and 68 trials per input, the same LLM produced **50 correct first proposals with graph-selected context and 33 with the full-state prompt**. The graph-selected input used **52.7% fewer tokens**. Median time in model calls, including retries, was 8.13 seconds with graph-selected context and 10.09 seconds with the full-state prompt. Both reached 65/68 correct within four drafts. In the six-bag repair example, the graph showed the LLM that Fern could load Bag 74 while Jack waited for a repair. [Benchmark results](https://github.com/ValerioBelcamino/Moonmail/blob/main/benchmarks/results/README.md) · [Paired repair decisions](https://github.com/ValerioBelcamino/Moonmail/blob/main/benchmarks/results/midrun-6-shared-driver/README.md#trial-1)

## Try it

Open the public replay at Jack’s breakdown. Select **Repair forklift** or **Use station hoist** on the timeline. Both paths replay from the same fault. The graph shows why the driver enables a repair, why the probe leads to the station hoist, and why Jack keeps the signing job. **Query graph** runs Cypher in your browser. [Replay a forklift failure](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault)

From the downloaded project, `docker compose up --build` or `uv run --locked -m moonmail` starts the browser station at `http://127.0.0.1:8041/`. **Play** replays recorded decisions. **Quick guide** points to the controls as you use them. **Robot bodies** traces chassis, tools and skills. In **Run options → New run → Custom fleet**, you can change the active orders and the number of robots of each type, then watch a fresh simulation beside its action graph. The local planner needs no key. You can also connect your own Azure OpenAI deployment for fresh LLM proposals. **Query graph** pauses at a selected step and queries the evidence available then. The three bundled runs and each new experiment have their own persistent Relate file.

## What we built with

Relate’s embedded Python API, Cypher traversals and transactions power plan storage, readiness and fault impact. The dispatcher used Azure OpenAI’s Responses API to generate the bundled proposals. Z3 checks assignments and causal support. FastAPI and Three.js serve the interactive simulation. Blender, Skia and FFmpeg made the film from recorded motion and graph events. Google Gemini TTS provided the narration and ImageGen provided the backdrop. We used AI coding tools to help implement, test and edit Moonmail. We composed the film’s background music.

We built the railway delivery scenario, embodiment and action graphs, recorded dispatches and film for this entry.

## Submission materials

- [Competition film · 1 min 59 s](https://github.com/ValerioBelcamino/Moonmail/raw/refs/heads/main/moonmail-demo.mp4) · [English captions](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/moonmail.en.srt)
- [Architecture slides (PDF)](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/presentation.pdf) · [Source repository](https://github.com/ValerioBelcamino/Moonmail)
- [Depot portrait](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/depot.webp) · [Robot capabilities](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/embodiment-frame.webp) · [Final fleet plan](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/fleet-action-graph.webp)
- [Competition requirements](https://relate.devpost.com/#requirements) · [Official rules](https://relate.devpost.com/rules)
