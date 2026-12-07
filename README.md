# Moonmail

A fleet of robots must load each mailbag onto the right coach and sign its delivery slip before the train can leave. When a forklift fails, the dispatcher needs to know which jobs can continue and who can finish the delivery.

**Moonmail stores the fleet, depot and current plan in Relate, Neo4j’s embedded graph database.** A language model reads the graph to find eligible robots and proposes jobs and their order. A validator checks the plan before the robots move. After a fault, the model can change the blocked jobs and keep the assignments that still work.

[Replay a forklift failure](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault) · [Watch the film · 1 min 59 s](moonmail-demo.mp4) · [Run the station](#run-it) · [Architecture slides (PDF)](docs/presentation.pdf) · [Repository guide](#repository-guide)

The browser replay opens when Jack’s forklift fails. On the timeline, choose **Repair forklift** to see Patch use the hex driver, or **Use station hoist** to see what the dispatcher does when Patch has an inspection probe. You can play either path again from the same fault. **Query graph** shows the evidence for the selected recording. Both work without an account or model key.

Across 68 paired trials, the same model produced **50 correct first proposals with graph-selected context and 33 with the full-state prompt**. Both reached the correct outcome in 65 of 68 trials within four proposals. Graph-selected context used **52.7% fewer tokens**. Median time in model calls, including retries, was **8.13 seconds versus 10.09 seconds**. [Planning benchmark and recorded decisions](benchmarks/results/README.md)

## From a goal to an executable plan

Moonmail uses Relate in **single-file mode**. Each dispatch writes `runs/<id>/episode.rl` so you can reopen its fleet, plan revisions and custody history together after the station stops. The three bundled dispatches include those same inspectable files. [Recorded Relate stores](viewer/public/episodes/) · [Open and query a recording](docs/running.md#replay-a-model-decision)

Moonmail’s local symbolic planner works backward from the goal through the actions that can satisfy it. The LLM reads the same action contracts and proposes its own directed acyclic graph (DAG), choosing which actions to combine and which must finish first. Both planners can replan after a fault. The LLM can also revise a rejected draft using the validator’s explanation. Z3 checks robot assignments in either mode. [How the planners use the graph](docs/architecture.md#how-the-two-planners-use-the-graph)

```mermaid
---
config:
  flowchart:
    padding: 8
    nodeSpacing: 32
    rankSpacing: 32
---
flowchart TB
    accTitle: The dispatch loop
    accDescr: Relate supplies planning context to the LLM. The validator checks the proposed action graph and records the accepted revision. The executor reads ready actions and writes their effects back to Relate.
    store[(Relate)] -->|Goal and candidates| model[LLM orchestrator]
    model -->|Draft DAG| validator[Validator + Z3]
    validator -.->|Failed check| model
    validator -->|Accepted revision| store
    store -->|Ready actions| executor[Executor]
    executor -->|Updated facts| store
    classDef memory fill:#21443e,stroke:#83b7a6,color:#f1f8f1
    classDef component fill:#f1efe4,stroke:#829a93,color:#203739
    class model,validator,executor component
    class store memory
```

In one recorded run, the validator rejects a repair because the mechanic’s probe does not fit the broken carriage. The LLM switches the load to the station hoist and keeps the existing signing assignment. Both plan revisions point to the same signing action in Relate. [Compare two recoveries from the same fault](docs/architecture.md#a-decision-you-can-reproduce)

<details>
<summary>See one recorded dispatch move through the loop</summary>

[![Animated walkthrough showing the graph read, model proposal, validation and revised dispatch.](docs/station-tour.webp)](docs/presentation.pdf)

</details>

## What makes a robot eligible?

The fleet graph exists before the first plan. An **embodiment** records a robot body’s height, reach and supported skills. For a lift, the query matches the chassis and a mounted carriage to the same skill on the same robot. The accepted load action links to that robot and requires the carriage to be online when it runs. [Embodiment queries](docs/architecture.md#how-a-body-becomes-a-planning-choice) · [Full graph schema](docs/graph-schema.md)

```mermaid
---
config:
  flowchart:
    padding: 8
    nodeSpacing: 32
    rankSpacing: 32
---
flowchart TB
    accTitle: How an assigned action connects to the fleet and current state
    accDescr: An action is assigned to a robot and requires world facts. The robot has a chassis and can mount a tool. For a tool-dependent skill, both paths reach the same skill.
    action[Action] -->|ASSIGNED_TO| robot[Robot]
    action -->|REQUIRES| fact[World fact]
    robot -->|INSTANCE_OF| body[Embodiment]
    robot -->|MOUNTS| tool[Tool]
    body -->|HAS_SKILL| skill[Skill]
    tool -->|PROVIDES| skill
    classDef connected fill:#21443e,stroke:#83b7a6,color:#f1f8f1
    classDef entity fill:#f1efe4,stroke:#829a93,color:#203739
    class action,body,tool,fact entity
    class robot,skill connected
```

## Run it

From a clone or the extracted project ZIP, run either command. [Download ZIP](https://github.com/ValerioBelcamino/Moonmail/archive/refs/heads/main.zip)

| Docker Compose | Python via uv |
| --- | --- |
| `docker compose up --build` | `uv run --locked -m moonmail` |

**[Open the guide on your local station](http://127.0.0.1:8041/?guide=1).** Replay three recorded LLM dispatches or run a different fleet with the keyless local planner. For fresh LLM decisions, connect your own deployment. [Experiments and LLM setup](docs/running.md)

## Repository guide

| To explore | Open |
| --- | --- |
| Inspect a decision in the database | [Worked example and Cypher](docs/architecture.md) · [Three recorded Relate files](viewer/public/episodes/) |
| Compare the same LLM with two ways of reading the world | [Paired decisions and scores](benchmarks/results/README.md) · [Benchmark design and reproduction](benchmarks/README.md) |
| Follow the implementation | [Dispatch loop](moonmail/episode.py) · [LLM tools](moonmail/mail_agent.py) · [Validator](moonmail/mail_planning.py) · [Relate queries](moonmail/mail_store.py) · [Viewer](viewer/src/) |
| Review the competition materials | [Submission brief and Devpost checklist](docs/submission.md) · [English captions](docs/moonmail.en.srt) · [How the film was made](tools/film_review/README.md) |
