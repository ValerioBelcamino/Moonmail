# Moonmail

**Moonmail uses Relate to assign railway jobs to robots with the right equipment and replan when a forklift fails.**

## What it does

Four robots must deliver a mailbag and sign its slip before a train can leave. Only Jack has the chassis and working carriage needed to lift the tray with a forklift. At the start, either Jack or Patch, the mechanic, can sign. When that carriage slips, the dispatcher needs to know which work is blocked and which assignment it can keep.

Moonmail stores the depot, robot bodies, tools and execution history in one embedded Relate file per run. The language model proposes the remaining jobs and their dependencies together. A validator checks the draft and the yard runs compatible jobs in parallel. When a carriage fails, the graph tells the model which assignments survive, which mechanic can repair it and which bags can still reach their coaches by hoist. A fleet operator can inspect the revised plan and trace a change back to the fault.

## What to look for

In the film, the fault blocks loading and delays departure. Jack keeps the signing job. Both plan revisions point to that same action in Relate. In the larger depot, five jobs start together. For three bags, departure waits for three loads and three signatures. The station hoist reaches Coach B in both interactive recordings. With a hex driver, Patch repairs Jack. With an inspection probe, the dispatcher sends Skim to the hoist.

Across 20 checkpoints and 68 trials per input, the same LLM produced **50 correct first proposals with graph-selected context and 33 with the full-state prompt**. The graph-selected input used **52.7% fewer tokens**. Median time in model calls, including retries, was 8.13 seconds with graph-selected context and 10.09 seconds with the full-state prompt. Both reached 65/68 correct within four drafts. In the six-bag repair example, the graph showed the LLM that Fern could load Bag 74 while Jack waited for a repair. [Benchmark results](https://github.com/ValerioBelcamino/Moonmail/blob/main/benchmarks/results/README.md) · [Paired repair decisions](https://github.com/ValerioBelcamino/Moonmail/blob/main/benchmarks/results/midrun-6-shared-driver/README.md#trial-1)

## Try it

Open the public replay at Jack’s breakdown. Select **Repair forklift** or **Use station hoist** on the timeline. Both paths replay from the same fault. The graph shows why the driver enables a repair, why the probe leads to the station hoist, and why Jack keeps the signing job. **Query graph** runs Cypher in your browser. [Replay a forklift failure](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault)

From the downloaded project, `docker compose up --build` or `uv run --locked -m moonmail` starts the station at `http://127.0.0.1:8041/`. It includes three recorded LLM runs. In **Run options → New run → Custom fleet**, choose the orders and robots and run the local planner without a key. For fresh LLM proposals, copy `.env.example` to `.env.local` and enter your own Azure OpenAI endpoint, key and deployment name. The benchmark used `gpt-6-luna`. Each experiment saves its own queryable Relate file. [Setup and model configuration](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/running.md#connect-your-own-llm) · [Bundled graph files](https://github.com/ValerioBelcamino/Moonmail/tree/main/viewer/public/episodes)

## What we built with

Relate’s embedded Python API, Cypher traversals and transactions power plan storage, readiness and fault impact. The public replay runs Cypher in the browser with Relate WebAssembly. The dispatcher used Azure OpenAI’s Responses API to generate the bundled proposals. Z3 checks robot assignments alongside the validator’s checks on action dependencies and preconditions. FastAPI and Three.js serve the interactive simulation. Blender, Skia and FFmpeg made the film from recorded motion and graph events. Google Gemini TTS provided the narration and ImageGen provided the backdrop. We used Codex to help implement, test and document Moonmail. We composed the film’s background music.

We built the railway delivery scenario, embodiment and action graphs, recorded dispatches and film for this entry.

## Enter on Devpost

The title, pitch and project story above are ready for the entry. The deadline is **Friday, December 11, 2026 at 6:00 p.m. Pacific**, which is **Saturday, December 12 at 03:00 in Rome**. The official rules accept a short video or a working demo. The contest checklist specifically asks for a one-to-two-minute video. Supply both the film and the replay to cover both descriptions. [Contest checklist](https://relate.devpost.com/) · [Official rules, sections 3–4](https://relate.devpost.com/rules)

| Devpost field | What to enter |
| --- | --- |
| Project overview | Use **Moonmail** as the name and the opening bold sentence as the tagline. A 3:2 JPEG is ready for the gallery thumbnail. [Download thumbnail](https://raw.githubusercontent.com/ValerioBelcamino/Moonmail/main/docs/devpost-thumbnail.jpg) |
| Project story | Use **What it does**, **What to look for**, **Try it** and **What we built with** above. Keep the tool and AI credits with the story. |
| Built with | Relate by Neo4j, Cypher, Python, Z3, Azure OpenAI, WebAssembly, FastAPI, TypeScript, Three.js |
| Code repository | [Public Moonmail repository](https://github.com/ValerioBelcamino/Moonmail) |
| Try it out | [Interactive replay at the forklift failure](https://moonmail-dispatch.fusion-ai-la-0100.chatgpt.site/?reel=post&at=fault) |
| Video demo | Upload `moonmail-demo.mp4` to YouTube as **Unlisted** or **Public** with embedding enabled. Add the English caption file. Paste the resulting watch URL into the hackathon submission’s video field. [Download the film](https://raw.githubusercontent.com/ValerioBelcamino/Moonmail/main/moonmail-demo.mp4) · [Download captions](https://raw.githubusercontent.com/ValerioBelcamino/Moonmail/main/docs/moonmail.en.srt) · [Devpost video instructions](https://help.devpost.com/article/85-uploading-a-demo-video) |
| Supporting material | Link the architecture PDF and benchmark in the story. Slide 12 opens the replay. The case pages include the prompts, validator replies and saved graphs. [Slides](https://github.com/ValerioBelcamino/Moonmail/blob/main/docs/presentation.pdf) · [Benchmark](https://github.com/ValerioBelcamino/Moonmail/blob/main/benchmarks/results/README.md) |

### Before pressing Submit

1. In GitHub, open **About ⚙ → Topics**, enter `relate` and save. Keep the repository public and tagged through the winner announcement. The organizers also recommend the optional topic `relate-neo4j-hackathon`. [Contest checklist](https://relate.devpost.com/)
2. Register for the hackathon, open the Moonmail entry and confirm the team list. Check the originality and credits statement against the work actually submitted. Disclose any earlier code or libraries reused for this entry and confirm permission for the film assets and music. [Official rules, sections 2–4](https://relate.devpost.com/rules)
3. In a signed-out browser, play the embedded film with sound and captions. Open **Try it out**, choose **Use station hoist**, and open **Query graph** on the rejected repair. Check that the PDF link opens from the entry preview.
4. Choose **Submit project** on the hackathon entry. In **My projects**, confirm Moonmail shows **Submitted** for the Relate hackathon. [Devpost submission instructions](https://help.devpost.com/article/122-how-to-enter-a-submission)
