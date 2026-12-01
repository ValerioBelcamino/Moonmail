# 3 orders · carriage for Bag 47 alone · hex driver

Deliver Bag 47, Bag 52, Bag 68 to the addressed coaches and sign every waybill before releasing one train.

3 orders · 9 robots · 4 body types in use · 26 eligible action–actor pairs.

The expected outcome is a plan reaching the goal.

Both planners inherit the same verified plan. Bag 47 has already crossed. Jack’s carriage goes offline before loading. Patch carries a hex driver. The station hoist connects to Bag 47’s coach.

## The checkpoint

| Bag | Cargo | Waybill | Assigned forklift | Carriage |
| --- | --- | --- | --- | --- |
| 47 | platform | unsigned | Jack | offline |
| 52 | staged | signed | Fern | online |
| 68 | aboard | unsigned | Fern | online |

The fault invalidates `47/load` and blocks the shared departure. 4 pending actions keep their assignments and surviving dependencies.

## The paired decisions

Each row compares independent model calls on the same saved world. Drafts summarize the requested operations. The raw traces include every dependency, nomination, validator reply and executed action.

### Trial 1

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | 2 × sign, repair carriage, 2 × load coach, cross hatch, release train | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | Accepted | Rejected. 47/load names a predecessor outside this proposal. |
| Draft 2 | — | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | — | Accepted |
| Executed assignments for Bag 47 | Patch · sign, Patch · repair carriage, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 3/3 aboard · 3/3 signed | Signal green · 3/3 aboard · 3/3 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 3,247 | 12,410 |
| Model time / validator time | 8.77 s / 6 ms | 8.89 s / 6 ms |
| Evidence | [Raw trace](relate-1.json) · [Final Relate file, gzip](relate-1.rl.gz) | [Raw trace](flat-1.json) · [Final Relate file, gzip](flat-1.rl.gz) |

### Trial 2

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | Rejected. depart names a predecessor outside this proposal. | Accepted |
| Draft 2 | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train | — |
| Validator | Accepted | — |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 3/3 aboard · 3/3 signed | Signal green · 3/3 aboard · 3/3 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 6,393 | 6,244 |
| Model time / validator time | 16.21 s / 5 ms | 6.25 s / 8 ms |
| Evidence | [Raw trace](relate-2.json) · [Final Relate file, gzip](relate-2.rl.gz) | [Raw trace](flat-2.json) · [Final Relate file, gzip](flat-2.rl.gz) |

### Trial 3

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | Accepted | Accepted |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 3/3 aboard · 3/3 signed | Signal green · 3/3 aboard · 3/3 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 3,186 | 6,317 |
| Model time / validator time | 9.20 s / 6 ms | 6.95 s / 6 ms |
| Evidence | [Raw trace](relate-3.json) · [Final Relate file, gzip](relate-3.rl.gz) | [Raw trace](flat-3.json) · [Final Relate file, gzip](flat-3.rl.gz) |

### Trial 4

| Decision | Graph-selected context | Full-state prompt |
| --- | --- | --- |
| Draft 1 | repair carriage, 2 × load coach, cross hatch, 2 × sign, release train | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | Accepted | Rejected. 47/load names a predecessor outside this proposal. |
| Draft 2 | — | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | — | Accepted |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 3/3 aboard · 3/3 signed | Signal green · 3/3 aboard · 3/3 signed |
| Expected outcome reached | Yes | Yes |
| Total tokens | 3,173 | 12,337 |
| Model time / validator time | 8.46 s / 6 ms | 12.10 s / 7 ms |
| Evidence | [Raw trace](relate-4.json) · [Final Relate file, gzip](relate-4.rl.gz) | [Raw trace](flat-4.json) · [Final Relate file, gzip](flat-4.rl.gz) |

## What the planners could see

[Full-state prompt](flat-input.json) · [Graph-selected context](relate-input.json) · [Shared instructions and graph evidence](case.json) · [Decision-time Relate database](decision.rl)

<details>
<summary>Loading routes supplied to the graph-informed planner</summary>

| Bag | Loading action | Equipment at the checkpoint |
| --- | --- | --- |
| 47 | load coach | Jack’s forks are offline. Patch can repair them. Patch’s hex driver fits the carriage’s hex collar. |
| 47 | use station hoist | Skim can use the station hoist for Coach A. |
| 52 | load coach | Fern’s forks are online. |
| 52 | use station hoist | The station hoist does not reach Coach B. |

</details>

<details>
<summary>Loading carriages at the checkpoint (3 rows)</summary>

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
| Draft 1 | repair carriage, 2 × load coach, 2 × sign, cross hatch, release train |
| Validator | Accepted |
| Executed assignments for Bag 47 | Patch · repair carriage, Patch · sign, Jack · load coach |
| Final facts | Signal green · 3/3 aboard · 3/3 signed |
| Expected outcome reached | Yes |
| Evidence | [Raw trace](local-1.json) · [Final Relate file, gzip](local-1.rl.gz) |

[All cases](../README.md)
