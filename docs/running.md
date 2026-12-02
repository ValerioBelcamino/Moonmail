# Run and explore Moonmail

Clone or download the public repository and open a terminal in the extracted project directory.

## Start the station

| Launcher | Command | Where new runs live |
| --- | --- | --- |
| Docker Engine or Docker Desktop with Compose 2.24+ | `docker compose up --build` | Named volume `dispatches` mounted at `/app/runs` |
| uv | `uv run --locked -m moonmail` | `runs/<id>/` in the checkout |

The first launch downloads dependencies. Both launchers serve the built frontend, competition film and recorded databases. Open the station at **http://127.0.0.1:8041/**. Ctrl+C stops the foreground server. With Docker, `docker compose down` removes the container and keeps the named volume. Use **Query graph → Download the embedded graph** to export a recording or a finished live run. [Install Docker](https://docs.docker.com/get-started/get-docker/) · [Install uv](https://docs.astral.sh/uv/getting-started/installation/)

## Replay a model decision

[Replay a forklift failure in your browser](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault) or [open it on a running local station](http://127.0.0.1:8041/?reel=post&at=fault). The timeline splits where Jack’s forklift fails, at step 26. Select **Repair forklift** to watch Patch use the hex driver. Select **Use station hoist** to see why the validator rejects a repair with the inspection probe and how Skim loads the bag instead. Either button replays its recording from the fault, even after the train leaves. Select **Forklift failure** to pause at the split. The map and graph follow the selected recording. Playback makes no LLM calls.

1. **Quick guide** points to the controls one at a time. Click the highlighted button to use it. **Skip guide** or Escape dismisses the hints, and **Quick guide** restarts them at your current step. **Play** follows a recorded dispatch. **Next event** advances one decision and the timeline lets you revisit any step.
2. **Robot bodies** shows a selected robot’s chassis, skills and equipment. Select Jack and compare the carriage before and after the collar slip. **Dispatch graph** returns to the plan.
3. **Query graph** pauses the viewer. Choose a question and expand **Show Cypher and parameters**. World facts and action status come from the last graph commit at or before the playhead. **Eligible robots and missing preconditions** shows the most recent planning read. After Jack’s forks fail, compare the **equipment** column in the two recordings. It shows which tool fits the carriage and who can use the station hoist. The same view is available in a live run while the dispatcher continues working.
4. **Write Cypher on the completed run** accepts your own read-only `MATCH … RETURN` query. Its example binds `$tick` to the playhead. The file includes the full execution history, so use a tick predicate when asking historical questions.
5. Open **Planner input, proposal and feedback** to see what the model received, which jobs it proposed and why the validator accepted or rejected the draft. [Jump to Jack’s fault](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault) · [Jump to the probe rejection](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post-probe&at=rejected)

## Run a different fleet

Open **Run options → Recordings** to replay any of the three saved LLM runs from the beginning. **Run options → New run** opens the fleet and planner settings for a new database and simulation. **Local planner** computes a deterministic proposal. **LLM orchestrator** uses your own deployment. Both use the same Relate state, validator and executor.

When a live run finishes, bookmark its `?run=…` address. Opening it again on the same station replays that dispatch and lets you query its saved graph without a model key. Docker keeps these runs in the `dispatches` volume.

Choose **Custom fleet** for one to three orders. Each active bay has room for one picker and one low courier. Counts fill bays in order of bag 47, 52, then 68. Up to three platform forklifts and two mechanics can serve the active bays. Each bay is paired with a carriage for direct loading. Bay 47 also connects to the station lift. Platform robots with scanning capability can sign. The tool selector equips the mechanics.

| Try this change | What to inspect |
| --- | --- |
| Two orders, two pickers, two couriers, one forklift, one mechanic with a driver. Choose **Lift collar slips**. | Both loads use Jack’s carriage. Inspect the fault, then the new dependencies on one compatible repair. |
| Keep two orders but select one courier and **Clear run**. | Bag 52 has no low courier in its bay. The graph shows the missing candidate and the train stays at red. |
| Select the **One order** preset. Run the collar slip with a driver, then a probe. | The hoist reaches Coach B in both setups. Only the driver lets Patch repair Jack. The two bundled recordings also show how the LLM handled this comparison. |

The map seed (0–9999) repeats starting positions. In the small depot it selects a shelf position and Skim’s starting tile. In the yard it selects one of two shelf positions per active bay. Different seeds can produce the same layout. **Hatch closes** and **Coach route withdrawn** create lasting holds when Bag 47 cannot reach a serving coach.

In this three-order run, Skim holds Bag 47 and no coach serves Northport. Open **Query graph** at the hold to inspect the missing route.

![The three-order depot paused at a red signal, with the blocked load and train release highlighted.](route-withdrawn.webp)

## Connect your own LLM

The recorded planning benchmark used `gpt-6-luna` on Azure OpenAI. Copy [.env.example](../.env.example) to `.env.local` alongside `compose.yaml`. Set `MOONMAIL_AZURE_ENDPOINT` to your Azure OpenAI resource endpoint, `MOONMAIL_AZURE_API_KEY` to its key and `MOONMAIL_AZURE_MODEL` to the deployment name. The deployment must support the Responses API, tool calling and low reasoning effort. The local server reads these settings. Both Git and the Docker build context exclude the private file. [Microsoft’s endpoint guide](https://learn.microsoft.com/en-us/azure/ai-studio/ai-services/concepts/endpoints)

Restart with **`docker compose up`** or **`uv run --locked --env-file .env.local -m moonmail`**. In **Run options → New run → Planner** choose **LLM orchestrator**, configure the fleet and start the run. The new proposals and retries use your deployment.

## Inspect from the terminal

The planning benchmark includes 20 checkpoints and runs without the 3D viewer. Open the report to compare all 68 paired decisions without a model key. To see why a healthy forklift could keep working during a repair, use `uv run --locked -m moonmail bench inspect midrun-6-shared-driver --why` to query the saved database. [Results](../benchmarks/results/README.md) · [Inspection and reproduction commands](../benchmarks/README.md)

- Bundled stores are `viewer/public/episodes/post.rl`, `post-probe.rl` and `yard.rl`. Their JSON companions provide layout and motion. Run `uv run --locked python tools/inspect_dispatch.py` to query the recorded decisions directly.
- Run `uv run --locked -m moonmail run --mission mail --seed 7 --service-kit probe --fault forks` for a terminal experiment. The command prints the outcome and the store path. For a store in the station’s `runs/<id>/` directory, open `http://127.0.0.1:8041/?run=<id>` to see the same experiment in the viewer. For a two-bay shared-forklift experiment, use `uv run --locked -m moonmail run --fleet 2 2 2 1 1 --service-kit driver --fault forks`.

## Develop and test

The Python server and Docker image serve the checked-in viewer. To change it, install Node 22.12+ or 24 and run these commands from the repository root.

```bash
uv run --locked pytest -q
npm --prefix viewer ci
npm --prefix viewer test
npm --prefix viewer run build
```

For live frontend edits, leave the Python server running on port 8041. In a second terminal, run `npm --prefix viewer run dev` and open the URL printed by Vite. The development server forwards graph requests, the film and the slides to Python. Rebuild the viewer before starting the packaged station with your changes.

The editable slides open offline with the arrow keys. With Chromium installed for Playwright, `uv run --script tools/export_presentation.py` rebuilds the PDF and the README preview. [Slide source](presentation.html) · [Playwright browser setup](https://playwright.dev/python/docs/browsers) · [Film sources](../tools/film_review/README.md)

To reproduce the public replay after installing the viewer dependencies, run `uv run --locked python -m tools.export_replay runs/public-replay` with an empty output directory. Serve that directory with `python -m http.server 8042 --directory runs/public-replay`. Playback uses events read from the two bundled Relate files. The query inspector runs Cypher in a browser worker using Relate WebAssembly and a copy of the selected recording’s graph. You can also download the original `.rl` file from the inspector.
