"""Embodiment, handling and instrument queries for dispatch."""


def loading_route_summary(context, operation):
    """Describe the equipment in a saved planning read for a human reader."""
    contracts = context["operators"]
    route = contracts[operation]
    actors = sorted(route["eligible_and_approach"])
    bag, _, job = operation.rpartition("/")
    if job == "hoist":
        connection = next((k for k in route["requires"] if k.rpartition("/")[2] == "lift"), None)
        if connection is None:
            return None
        order = context.get("orders", {}).get(bag, {})
        coach = order.get("coach") or context.get("destination") or "this coach"
        if context["world"][connection] != route["requires"][connection]:
            return f"The station hoist does not reach {coach}."
        if actors:
            return f"{' or '.join(actors)} can use the station hoist for {coach}."
        return f"The hoist reaches {coach}, but no eligible robot can operate it."

    if job != "load":
        return None
    if not actors:
        return "No forklift qualifies for this load."
    forks = next((k for k in route["requires"] if k.rpartition("/")[2] == "forks"), None)
    if forks is None:
        return None
    owners = " and ".join(f"{actor}’s forks" for actor in actors)
    if context["world"][forks] == route["requires"][forks]:
        return f"{owners} are online."
    details = [f"{owners} are offline."]
    repairers = sorted({
        robot for contract in contracts.values()
        if contract["establishes"].get(forks) == route["requires"][forks]
        for robot in contract["eligible_and_approach"]
    })
    if repairers:
        details.append(f"{' or '.join(repairers)} can repair them.")
    else:
        details.append("No robot can repair them.")
    for tool in context.get("instrument_interfaces", []):
        if tool.get("patient") and tool["patient"] not in actors:
            continue
        instrument = f"{tool['robot']}’s {tool['instrument'].lower()}"
        if tool["fits"] == tool["needs"] and tool["robot"] in repairers:
            details.append(f"{instrument} fits the carriage’s {tool['needs'].lower()}.")
        elif tool["fits"] != tool["needs"]:
            details.append(
                f"{instrument} fits a {tool['fits'].lower()}. "
                f"The carriage has a {tool['needs'].lower()}."
            )
    return " ".join(dict.fromkeys(details))


def equipment_notes(context, operations=None):
    """Explain selected actions using only the facts in this planning read."""
    supplied = {
        op: description
        for routes in context.get("loading_equipment_by_required_cargo", {}).values()
        for op, description in routes.items()
    }
    return {
        op: note
        for op in (supplied if operations is None else operations)
        if (note := loading_route_summary(context, op) or supplied.get(op))
    }


LIFTS = """MATCH (r:Robot)-[:INSTANCE_OF]->(b)-[:HAS_SKILL]->(s:Skill)
      <-[:DOCKS_WITH]-(l:LoadingLift)-[:FEEDS]->(d:Station)
      <-[:DELIVER_TO]-(o:Order)-[:REQUESTS]->(p:Parcel)-[:USES]->(tray:Tray),
      (l)-[:ACCEPTS]->(tray)
RETURN r.id AS robot, b.id AS body, s.id AS skill, l.id AS lift,
       d.id AS station, o.id AS mission, l.x AS x, l.z AS z, l.cycle AS cycle
ORDER BY lift, robot"""

REPAIRS = """MATCH (patient:Robot)-[:MOUNTS]->(t:Tool {online:false})-[:RESTORED_BY]->(op),
      (op)-[:REQUIRES]->(skill:Skill)<-[:HAS_SKILL]-(b:Embodiment)<-[:INSTANCE_OF]-(r:Robot),
      (r)-[:MOUNTS]->(i:Instrument {online:true})-[:FITS]->(port:Interface)<-[:USES_PORT]-(op),
      (t)-[:PROVIDES]->(handling:Skill)<-[:HANDLED_WITH]-(:Tray)<-[:USES]-(:Parcel),
      (patient)-[:INSTANCE_OF]->(:Embodiment)-[:HAS_SKILL]->(handling)
WHERE r.id <> patient.id AND b.reach >= t.port_cm
RETURN r.id AS actor, b.id AS body, skill.id AS skill, i.id AS instrument,
       port.id AS port, op.id AS operation, op.ticks AS ticks, t.id AS target,
       patient.id AS patient, handling.id AS restored
ORDER BY actor, target, instrument"""

SERVICE_INTERFACES = """MATCH (r:Robot)-[:INSTANCE_OF]->(b)-[:HAS_SKILL]->(s)<-[:REQUIRES]-(op)
      <-[:RESTORED_BY]-(t:Tool {online:false}), (op)-[:USES_PORT]->(need),
      (r)-[:MOUNTS]->(i:Instrument {online:true})-[:FITS]->(fits)
RETURN r.id AS robot,i.id AS instrument,fits.id AS fits,need.id AS needs"""

HANDLING = """MATCH (r:Robot {id:$actor})-[:INSTANCE_OF]->(b)-[:HAS_SKILL]->(s)
      <-[:HANDLED_WITH]-(tray:Tray)<-[:USES]-(p:Parcel), (station:Station {id:$station})
WHERE b.reach >= station.cm
RETURN r.id AS robot,b.id AS body,s.id AS skill,tray.id AS tray,p.id AS parcel,
       b.reach AS reach,station.cm AS height,station.id AS station"""
