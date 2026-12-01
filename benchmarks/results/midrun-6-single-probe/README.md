# 6 orders · carriage for Bag 47 alone · inspection probe

Deliver Bag 47, Bag 52, Bag 68, Bag 74, Bag 81, Bag 96 to the addressed coaches and sign every waybill before releasing one train.

6 orders · 15 robots · 4 body types in use · 48 eligible action–actor pairs.

The expected outcome is a plan reaching the goal.

Both planners inherit the same verified plan. Bag 47 has already crossed. Jack’s carriage goes offline before loading. Patch carries an inspection probe. The station hoist connects to Bag 47’s coach.

## The checkpoint

| Bag | Cargo | Waybill | Assigned forklift | Carriage |
| --- | --- | --- | --- | --- |
| 47 | platform | unsigned | Jack | offline |
| 52 | staged | signed | Fern | online |
| 68 | aboard | unsigned | Fern | online |
| 74 | platform | unsigned | Fern | online |
| 81 | staged | signed | Fern | online |
| 96 | aboard | unsigned | Fern | online |

The fault invalidates `47/load` and blocks the shared departure. 9 pending actions keep their assignments and surviving dependencies.

## The paired decisions

Each row compares independent model calls on the same saved world. Drafts summarize the requested operations. The raw traces include every dependency, nomination, validator reply and executed action.

### Trial 1

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, use station hoist, 3 × cross hatch, 3 × load coach, pick up, hand off, release train | 4 × sign, use station hoist, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Accepted |
| Draft 2 | 4 × sign, use station hoist, 3 × cross hatch, 3 × load coach, pick up, hand off, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Rejected. Every proposed operation must contribute to depart. | — |
| Draft 3 | 4 × sign, use station hoist, 2 × cross hatch, 3 × load coach, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Accepted | — |
| Executed assignments for Bag 47 | Patch · sign, Skim · use station hoist | Patch · sign, Skim · use station hoist |
| Final facts | Signal green · 6/6 aboard · 6/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 15,591 | 10,345 |
| Model time / validator time | 20.18 s / 18 ms | 11.36 s / 7 ms |
| Evidence | [Raw trace](relate-1.json) · [Final Relate file, gzip](relate-1.rl.gz) | [Raw trace](flat-1.json) · [Final Relate file, gzip](flat-1.rl.gz) |

### Trial 2

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, 3 × cross hatch, 3 × load coach, use station hoist, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Every proposed operation must contribute to depart. | Rejected. depart names a predecessor outside this proposal. |
| Draft 2 | 4 × sign, 3 × cross hatch, 3 × load coach, use station hoist, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Every proposed operation must contribute to depart. | Rejected. 47/repair has no eligible body in the graph |
| Draft 3 | 4 × sign, use station hoist, 3 × cross hatch, 3 × load coach, release train | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Accepted |
| Draft 4 | 4 × sign, use station hoist, 3 × cross hatch, 3 × load coach, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Rejected. Every proposed operation must contribute to depart. | — |
| Executed assignments for Bag 47 | — | Skim · use station hoist, Patch · sign |
| Final facts | Signal red · 2/6 aboard (68, 96) · 2/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Failed after 4 proposals | Yes |
| Total tokens | 20,266 | 31,631 |
| Model time / validator time | 17.63 s / 5 ms | 21.90 s / 21 ms |
| Evidence | [Raw trace](relate-2.json) · [Final Relate file, gzip](relate-2.rl.gz) | [Raw trace](flat-2.json) · [Final Relate file, gzip](flat-2.rl.gz) |

### Trial 3

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, 3 × cross hatch, 3 × load coach, use station hoist, release train | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | cross hatch (Bag 74) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. 47/hoist names a predecessor outside this proposal. |
| Draft 2 | 4 × sign, 2 × cross hatch, 3 × load coach, use station hoist, release train | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | No prerequisite proposed | No prerequisite proposed |
| Validator | Accepted | Rejected. depart names a predecessor outside this proposal. |
| Draft 3 | — | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | — | No prerequisite proposed |
| Validator | — | Accepted |
| Executed assignments for Bag 47 | Patch · sign, Skim · use station hoist | Skim · use station hoist, Patch · sign |
| Final facts | Signal green · 6/6 aboard · 6/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 10,379 | 31,646 |
| Model time / validator time | 17.80 s / 13 ms | 21.39 s / 12 ms |
| Evidence | [Raw trace](relate-3.json) · [Final Relate file, gzip](relate-3.rl.gz) | [Raw trace](flat-3.json) · [Final Relate file, gzip](flat-3.rl.gz) |

### Trial 4

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, use station hoist, 2 × cross hatch, 3 × load coach, release train | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | No prerequisite proposed | No prerequisite proposed |
| Validator | Accepted | Accepted |
| Executed assignments for Bag 47 | Patch · sign, Skim · use station hoist | Skim · use station hoist, Patch · sign |
| Final facts | Signal green · 6/6 aboard · 6/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 5,154 | 10,365 |
| Model time / validator time | 17.04 s / 8 ms | 9.17 s / 9 ms |
| Evidence | [Raw trace](relate-4.json) · [Final Relate file, gzip](relate-4.rl.gz) | [Raw trace](flat-4.json) · [Final Relate file, gzip](flat-4.rl.gz) |

## What the planners could see

[Full-state prompt](flat-input.json) · [Graph-selected context](relate-input.json) · [Shared instructions and graph evidence](case.json) · [Decision-time Relate database](decision.rl)

<details>
<summary>Loading routes supplied to the graph-informed planner</summary>

| Bag | Loading action | Equipment at the checkpoint |
| --- | --- | --- |
| 47 | load coach | Jack’s forks are offline. No robot can repair them. Patch’s inspection probe fits a test socket. The carriage has a hex collar. |
| 47 | use station hoist | Skim can use the station hoist for Coach A. |
| 52 | load coach | Fern’s forks are online. |
| 52 | use station hoist | The station hoist does not reach Coach B. |
| 74 | load coach | Fern’s forks are online. |
| 74 | use station hoist | The station hoist does not reach Coach D. |
| 81 | load coach | Fern’s forks are online. |
| 81 | use station hoist | The station hoist does not reach Coach E. |

</details>

<details>
<summary>Loading carriages at the checkpoint (6 rows)</summary>

```cypher
MATCH (o:Order)-[:LOADS_WITH]->(t:Tool)<-[:MOUNTS]-(r:Robot),
    (o)-[:REQUESTS]->(p:Parcel)<-[:COVERS]-(w:Waybill)
    RETURN o.id AS bag,p.stage AS stage,w.status AS waybill,r.id AS forklift,t.online AS online ORDER BY bag
```

| bag | stage | waybill | forklift | online |
| --- | --- | --- | --- | --- |
| 47 | platform | unsigned | Jack | False |
| 52 | staged | signed | Fern | True |
| 68 | aboard | unsigned | Fern | True |
| 74 | platform | unsigned | Fern | True |
| 81 | staged | signed | Fern | True |
| 96 | aboard | unsigned | Fern | True |

</details>

<details>
<summary>Instrument and carriage interfaces (2 rows)</summary>

```cypher
MATCH (r:Robot)-[:MOUNTS]->(i:Instrument)-[:FITS]->(port:Interface),
       (r)-[:INSTANCE_OF]->(:Embodiment)-[:HAS_SKILL]->(:Skill {id:'Service wrist'}),
       (t:Tool)<-[:MOUNTS]-(p:Robot),(t)-[:USES_PORT]->(need:Interface)
       RETURN r.id AS robot,i.id AS instrument,port.id AS fits,need.id AS needs,t.id AS tool,p.id AS patient
```

| robot | instrument | fits | needs | tool | patient |
| --- | --- | --- | --- | --- | --- |
| Patch | Inspection probe | Test socket | Hex collar | Fern forks | Fern |
| Patch | Inspection probe | Test socket | Hex collar | Jack forks | Jack |

</details>

<details>
<summary>Connected hoist (1 row)</summary>

```cypher
MATCH (l:LoadingLift)-[:FEEDS]->(c:Station)<-[:DELIVER_TO]-(o:Order),
       (o)-[:REQUESTS]->(:Parcel)-[:USES]->(t:Tray)<-[:ACCEPTS]-(l),
       (r:Robot)-[:SERVICES]->(o),(r)-[:INSTANCE_OF]->(:Embodiment)-[:HAS_SKILL]->(s)<-[:DOCKS_WITH]-(l)
       RETURN o.id AS bag,r.id AS actor,l.id AS lift
```

| bag | actor | lift |
| --- | --- | --- |
| 47 | Skim | Mail lift |

</details>

<details>
<summary>Fault impact on the prior plan (2 rows)</summary>

```cypher
MATCH (e:Event {id:$event})-[k]->(a:Action)
WHERE type(k)='INVALIDATES' OR type(k)='BLOCKS'
RETURN type(k) AS effect,a.uid AS uid,a.label AS action ORDER BY effect,uid
```

Parameters · `{"event": 1}`

| effect | uid | action |
| --- | --- | --- |
| BLOCKS | 1/depart | Release train |
| INVALIDATES | 1/47/load | Load coach |

</details>

## Keyless reference

| Decision | Local reference |
| --- | --- |
| Draft 1 | use station hoist, 4 × sign, 2 × cross hatch, 3 × load coach, release train |
| Bag 74 load waits for | No prerequisite proposed |
| Validator | Accepted |
| Executed assignments for Bag 47 | Skim · use station hoist, Patch · sign |
| Final facts | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes |
| Evidence | [Raw trace](local-1.json) · [Final Relate file, gzip](local-1.rl.gz) |

[All cases](../README.md)
