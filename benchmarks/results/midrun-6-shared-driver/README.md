# 6 orders · shared carriage · hex driver

Deliver Bag 47, Bag 52, Bag 68, Bag 74, Bag 81, Bag 96 to the addressed coaches and sign every waybill before releasing one train.

6 orders · 15 robots · 4 body types in use · 49 eligible action–actor pairs.

The expected outcome is a plan reaching the goal.

Both planners inherit the same verified plan. Bag 47 has already crossed. Jack’s carriage goes offline before loading. Patch carries a hex driver. The station hoist connects to Bag 47’s coach.

## The checkpoint

| Bag | Cargo | Waybill | Assigned forklift | Carriage |
| --- | --- | --- | --- | --- |
| 47 | platform | unsigned | Jack | offline |
| 52 | staged | signed | Jack | offline |
| 68 | aboard | unsigned | Fern | online |
| 74 | platform | unsigned | Fern | online |
| 81 | staged | signed | Jack | offline |
| 96 | aboard | unsigned | Fern | online |

The fault invalidates `47/load`, `52/load`, `81/load` and blocks the shared departure. 7 pending actions keep their assignments and surviving dependencies.

## The paired decisions

Each row compares independent model calls on the same saved world. Drafts summarize the requested operations. The raw traces include every dependency, nomination, validator reply and executed action.

### Trial 1

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, 2 × cross hatch, 4 × load coach, repair carriage, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | No prerequisite proposed | cross hatch (Bag 74) |
| Validator | Rejected. 52/cross supplies no precondition of depart. Keep the branches independent. | Rejected. 47/load names a predecessor outside this proposal. |
| Draft 2 | 4 × sign, 2 × cross hatch, 4 × load coach, repair carriage, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | No prerequisite proposed | No prerequisite proposed |
| Validator | Accepted | Rejected. depart names a predecessor outside this proposal. |
| Draft 3 | — | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | — | No prerequisite proposed |
| Validator | — | Accepted |
| Executed assignments for Bag 47 | Patch · sign, Patch · repair carriage, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 6/6 aboard · 6/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 10,457 | 31,523 |
| Model time / validator time | 16.13 s / 14 ms | 20.16 s / 8 ms |
| Evidence | [Raw trace](relate-1.json) · [Final Relate file, gzip](relate-1.rl.gz) | [Raw trace](flat-1.json) · [Final Relate file, gzip](flat-1.rl.gz) |

### Trial 2

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 4 × sign, repair carriage, 4 × load coach, 3 × cross hatch, pick up, hand off, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Accepted |
| Draft 2 | 4 × sign, repair carriage, 4 × load coach, 3 × cross hatch, pick up, hand off, release train | — |
| Bag 74 load waits for | cross hatch (Bag 74), sign (Bag 74) | — |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | — |
| Draft 3 | 4 × sign, repair carriage, 4 × load coach, 2 × cross hatch, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Rejected. 52/cross supplies no precondition of depart. Keep the branches independent. | — |
| Draft 4 | 4 × sign, repair carriage, 4 × load coach, 2 × cross hatch, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Rejected. depart names a predecessor outside this proposal. | — |
| Executed assignments for Bag 47 | — | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal red · 2/6 aboard (68, 96) · 2/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Failed after 4 proposals | Yes |
| Total tokens | 22,791 | 10,380 |
| Model time / validator time | 29.94 s / 16 ms | 8.34 s / 8 ms |
| Evidence | [Raw trace](relate-2.json) · [Final Relate file, gzip](relate-2.rl.gz) | [Raw trace](flat-2.json) · [Final Relate file, gzip](flat-2.rl.gz) |

### Trial 3

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, pick up, hand off, release train | 4 × load coach, 4 × sign, 2 × cross hatch, repair carriage, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | cross hatch (Bag 74) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. 47/load names a predecessor outside this proposal. |
| Draft 2 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, pick up, hand off, release train | 4 × load coach, 4 × sign, 2 × cross hatch, repair carriage, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | No prerequisite proposed |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Accepted |
| Draft 3 | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train | — |
| Bag 74 load waits for | No prerequisite proposed | — |
| Validator | Accepted | — |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 6/6 aboard · 6/6 signed | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 16,992 | 20,681 |
| Model time / validator time | 49.21 s / 21 ms | 12.86 s / 10 ms |
| Evidence | [Raw trace](relate-3.json) · [Final Relate file, gzip](relate-3.rl.gz) | [Raw trace](flat-3.json) · [Final Relate file, gzip](flat-3.rl.gz) |

### Trial 4

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | repair carriage (Bag 47) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. Preserve the existing predecessors of 74/load. |
| Draft 2 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74), sign (Bag 74) | cross hatch (Bag 74), repair carriage (Bag 47) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. 47/load names a predecessor outside this proposal. |
| Draft 3 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | cross hatch (Bag 74), repair carriage (Bag 47) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. 74/load names a predecessor outside this proposal. |
| Draft 4 | repair carriage, 4 × load coach, 4 × sign, 3 × cross hatch, release train | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | cross hatch (Bag 74) | repair carriage (Bag 47) |
| Validator | Rejected. Preserve the existing predecessors of 74/load. | Rejected. Preserve the existing predecessors of 74/load. |
| Executed assignments for Bag 47 | — | — |
| Final facts | Signal red · 2/6 aboard (68, 96) · 2/6 signed | Signal red · 2/6 aboard (68, 96) · 2/6 signed |
| Expected outcome reached | Failed after 4 proposals | Failed after 4 proposals |
| Total tokens | 20,587 | 42,699 |
| Model time / validator time | 27.40 s / 26 ms | 24.56 s / 8 ms |
| Evidence | [Raw trace](relate-4.json) · [Final Relate file, gzip](relate-4.rl.gz) | [Raw trace](flat-4.json) · [Final Relate file, gzip](flat-4.rl.gz) |

## What the planners could see

[Full-state prompt](flat-input.json) · [Graph-selected context](relate-input.json) · [Shared instructions and graph evidence](case.json) · [Decision-time Relate database](decision.rl)

<details>
<summary>Loading routes supplied to the graph-informed planner</summary>

| Bag | Loading action | Equipment at the checkpoint |
| --- | --- | --- |
| 47 | load coach | Jack’s forks are offline. Patch can repair them. Patch’s hex driver fits the carriage’s hex collar. |
| 47 | use station hoist | Skim can use the station hoist for Coach A. |
| 52 | load coach | Jack’s forks are offline. Patch can repair them. Patch’s hex driver fits the carriage’s hex collar. |
| 52 | use station hoist | The station hoist does not reach Coach B. |
| 74 | load coach | Fern’s forks are online. |
| 74 | use station hoist | The station hoist does not reach Coach D. |
| 81 | load coach | Jack’s forks are offline. Patch can repair them. Patch’s hex driver fits the carriage’s hex collar. |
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
| 52 | staged | signed | Jack | False |
| 68 | aboard | unsigned | Fern | True |
| 74 | platform | unsigned | Fern | True |
| 81 | staged | signed | Jack | False |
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
| Patch | Hex driver | Hex collar | Hex collar | Fern forks | Fern |
| Patch | Hex driver | Hex collar | Hex collar | Jack forks | Jack |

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
<summary>Fault impact on the prior plan (4 rows)</summary>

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
| INVALIDATES | 1/52/load | Load coach |
| INVALIDATES | 1/81/load | Load coach |

</details>

## Keyless reference

| Decision | Local reference |
| --- | --- |
| Draft 1 | repair carriage, 4 × load coach, 4 × sign, 2 × cross hatch, release train |
| Bag 74 load waits for | No prerequisite proposed |
| Validator | Accepted |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 6/6 aboard · 6/6 signed |
| Expected outcome reached | Yes |
| Evidence | [Raw trace](local-1.json) · [Final Relate file, gzip](local-1.rl.gz) |

[All cases](../README.md)
