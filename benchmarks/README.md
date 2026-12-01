# Run and inspect the Moonmail planning benchmark

The benchmark asks whether an LLM makes better dispatch decisions when Relate computes which robots can act and which assignments survive a fault. The report covers all 20 checkpoints, including each rejected draft, confirmed hold and final train state. It opens directly on GitHub or in a checkout. [Results and paired traces](results/README.md)

## What changes between the two inputs?

| Planner input | What the LLM receives |
| --- | --- |
| Graph-selected context | Current facts, eligible robots and approach costs for each action, plus assignments and dependencies that survive a fault. After a fork failure, each bag still needed for the goal has its forklift, repair eligibility and hoist connection listed together. |
| Full-state prompt | Current facts, physical entities and relationships, chassis and equipment, service areas, coordinates, eligibility rules, and the plan before the observation. The model can derive candidates and surviving assignments from these records. |

Both start from private copies of the same Relate file. The model uses the station’s `read_dispatch_graph` and `propose_dag` tools to choose actions and dependencies. It can nominate an actor or delegate assignment to Z3. Both inputs use the same goal, action contracts, model settings, validator and four-proposal limit. After a rejection, each planner receives the reason its own proposal failed. Both inputs use the station’s plan writer. A headless benchmark executor applies the accepted actions in dependency order, checking stored guards and predecessors at each step. A separate graph read checks the final cargo, signatures and signal. Grid travel and animation run in the interactive station. [Station LLM loop](../moonmail/mail_agent.py) · [Validator](../moonmail/mail_planning.py) · [Benchmark executor](../moonmail/bench_cases.py)

## What do the cases test?

| Change | Decision the model must make |
| --- | --- |
| One, three or six orders | Build a plan of up to 31 actions with independent loading and signing branches. |
| Extra robots, a scanner chassis, or a missing courier | Assign a capable body in the right service area or hold the train. |
| Different starting facts or goal | Skip completed work. One goal asks only for Bag 52 aboard and the signal still red. |
| A broken carriage | Repair it with a compatible driver, use a connected hoist or hold if neither route works. |
| A fault partway through three or six orders | Preserve completed and unaffected work. Vary which bags share Jack’s carriage and whether Patch’s tool can repair it. |

A **correct first draft** reaches the requested goal or correctly holds an infeasible dispatch before receiving feedback. **Final success** allows up to four proposals. An exhausted budget, execution failure or provider error counts as a failed trial. With graph-selected context, the model submitted four rejected proposals on three feasible six-bag dispatches. Both inputs correctly held all 14 trains that could not depart. [Delivery and hold outcomes](results/README.md#deliveries-and-holds)

Token totals count all reported input and output tokens. **Time in model calls** adds the elapsed time for the initial read request and every proposal request that returned a response, including corrections. We compare the median of those per-trial totals. The benchmark logs local validation time separately. [Per-trial timings and token counts](results/scores.csv)

The recorded benchmark uses one deployment and 68 trials per input. We collected twelve cases with three repetitions each and eight mid-delivery cases with four each. Both inputs received the same number of trials for every case. Totals weight each trial equally. A deterministic reference runs once per case and is scored separately. [Collection settings and per-case schedule](results/suite.json)

## Inspect a decision without an API key

In the six-bag repair, Jack’s broken carriage blocks three loads. Bag 74 has already crossed the hatch and Fern can load it immediately. In trial 1, the full-state planner asked for another crossing. Moonmail kept Fern ready, corrected a separate departure dependency and released the train on its second proposal. The full-state planner released it on its third. Follow the **Bag 74 load waits for** row to see each draft. [Read the paired decisions](results/midrun-6-shared-driver/README.md#trial-1)

```bash
uv run --locked -m moonmail bench inspect midrun-6-shared-driver --trial 1
uv run --locked -m moonmail bench inspect midrun-6-shared-driver --why
uv run --locked -m moonmail bench inspect midrun-6-shared-driver --mode relate --trial 1 --input
```

The first command compares the drafts. The second runs the fault-impact and equipment queries against the saved database. The third prints the first proposal’s recorded messages, graph input and tool schema. Look for `loading_equipment_by_required_cargo`, or expand **Loading routes supplied to the graph-informed planner** on the case page. Running `bench inspect` on its own prints the full report.

Each case links to its starting database, the ordered execution in the trial JSON, and a compressed final Relate database. The `finished` property on a completed action orders work across the checkpoint. A verified hold leaves the signal red and the recorded cargo in place.

With Docker, build once with `docker compose build station`. The image includes the recorded evidence.

```bash
docker compose run --rm station /app/.venv/bin/python -m moonmail bench inspect midrun-6-shared-driver --trial 1
```

## Reproduce the benchmark

Connect your own model in `.env.local`, then run the full 20-case comparison. The default repetition schedule matches the published results. [Deployment setup](../docs/running.md#connect-your-own-llm)

```bash
uv run --locked -m moonmail bench run --mode paired --jobs 3 --env-file .env.local
```

For the keyless reference, run `uv run --locked -m moonmail bench run --mode local`. Either mode accepts `--case CASE` to select a checkpoint and the paired mode accepts `--repeats N` to override its repetition count. Each invocation writes a new report under `runs/bench/`. Use `bench inspect --results PATH` to read it or `bench run --resume --output PATH --env-file .env.local` to finish an interrupted run with its original settings.
