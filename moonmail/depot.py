"""The depot layout and embedded episode graph."""

import random
from contextlib import contextmanager
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class YardFleet(BaseModel):
    orders: int = Field(3, ge=1, le=3)
    pickers: int = Field(3, ge=0, le=3)
    couriers: int = Field(3, ge=0, le=3)
    forklifts: int = Field(2, ge=0, le=3)
    mechanics: int = Field(1, ge=0, le=2)

    @model_validator(mode="after")
    def bay_capacity(self):
        if max(self.pickers, self.couriers) > self.orders:
            raise ValueError(
                "Each active bay has space for one picker and one courier."
            )
        return self


class Scenario(BaseModel):
    mail_fault: Literal["forks", "hatch", "address"] | None = None
    mission: Literal["mail", "yard"] = "mail"
    jam: bool = True
    parcel_cm: int = Field(18, ge=1, le=60)
    seed: int = Field(7, ge=0, le=9999)
    service_kit: Literal["off", "driver", "probe"] = "off"
    fork_fault: bool = False
    fleet: YardFleet | None = None

    @model_validator(mode="after")
    def fleet_station(self):
        if self.fleet is not None and self.mission != "yard":
            raise ValueError("A custom fleet uses the yard mission.")
        return self


def layout(seed, service_kit="off"):
    """Build the one-order depot, including Patch’s outer service aisle."""
    rng = random.Random(seed)
    rack_x = rng.choice([1, 2, 3])
    return {
        "width": 14,
        "depth": 8,
        "wall": 6,
        "gates": {"Shutter": [6, 2], "Hatch": [6, 5]},
        "shelf": [rack_x, 1],
        "desk": [9, 3],
        "destination": "Coach B",
        "socket": [11, 2],
        "lift": [11, 5],
        "baggage": [8, 3],
        "obstacles": [[rack_x, 0], [11, 1], [2, 3], [9, 1]],
        "berths": [[[4, 5], [5, 5]], [[7, 5], [8, 5]]],
        "starts": {
            "Wick": [1, 4],
            "Skim": [rng.choice([3, 4]), 4],
            "Jack": [9, 4],
            **({"Patch": [10, 7]} if service_kit != "off" else {}),
        },
        "service_kit": service_kit,
    }


BODIES = [
    ("Wick", "Picker", 92, 60, 125, ["Carry", "Grip"]),
    ("Skim", "Courier", 14, 12, 12, ["Carry", "Passive deck", "Scan"]),
    ("Jack", "Lift", 64, 40, 85, ["Carry", "Fork", "Scan"]),
    ("Patch", "Service crawler", 59, 0, 82, ["Service wrist", "Scan"]),
]

LIFT_SKILL_LABEL = "Lift a tray"


def describe_lifting_skill(db):
    # Fork is the stable skill ID used by the recorded runs.
    db.execute(
        "MATCH (s:Skill {id:'Fork'}) SET s.label=$label,s.requires_tool=true",
        {"label": LIFT_SKILL_LABEL},
    )


def fork_state(tool, online):
    if tool is None:
        return "unmounted"
    return "online" if online else "offline"


@contextmanager
def transaction(db):
    db.autocommit = False
    try:
        yield
        db.commit()
    except BaseException:
        db.rollback()
        raise
    finally:
        db.autocommit = True


def seed_graph(db, scene, height):
    with transaction(db):
        db.execute(
            """CREATE (a:Zone {id:'Sorting'}), (b:Zone {id:'Platform'}),
            (g:Passage {id:'Shutter', cm:120, open:true}),
            (h:Passage {id:'Hatch', cm:36, open:true}),
            (a)-[:EXIT]->(g)-[:ENTERS]->(b), (a)-[:EXIT]->(h)-[:ENTERS]->(b),
            (s:Station {id:'Shelf', cm:110})-[:IN_ZONE]->(a),
            (t:Station {id:'Coach B', cm:75})-[:IN_ZONE]->(b),
            (p:Parcel {id:'Bag 47', cm:$height, stage:'shelf', stage_holder:'Shelf'})-[:HELD_BY]->(s),
            (o:Order {id:'Registered post'})-[:REQUESTS]->(p), (o)-[:DELIVER_TO]->(t),
            (m:Tray {id:'Mail tray'})<-[:USES]-(p),
            (m)-[:HANDLED_WITH]->(:Skill {id:'Grip'}),
            (m)-[:HANDLED_WITH]->(:Skill {id:'Fork'}),
            (m)-[:RESTS_ON]->(:Skill {id:'Passive deck'}),
            (:Skill {id:'Carry'}), (:Skill {id:'Scan'})""",
            {"height": height},
        )
        db.execute(
            """MATCH (s:Station {id:'Coach B'}), (tray:Tray), (deck:Skill {id:'Passive deck'})
            CREATE (l:LoadingLift {id:'Mail lift', x:$x, z:$z, cycle:16})-[:FEEDS]->(s),
            (l)-[:ACCEPTS]->(tray), (l)-[:DOCKS_WITH]->(deck),
            (other:LoadingLift {id:'Baggage chute',x:$bx,z:$bz,cycle:4})
                -[:FEEDS]->(:Station {id:'Coach A'}),
            (other)-[:ACCEPTS]->(tray), (other)-[:DOCKS_WITH]->(deck)""",
            {
                "x": scene["lift"][0],
                "z": scene["lift"][1],
                "bx": scene["baggage"][0],
                "bz": scene["baggage"][1],
            },
        )
        for name, body, cm, deck, reach, skills in BODIES:
            if name not in scene["starts"]:
                continue
            x, z = scene["starts"][name]
            zone = "Sorting" if x < scene["wall"] else "Platform"
            db.execute(
                """MATCH (z:Zone {id:$zone}) CREATE
                (r:Robot {id:$name, x:$x, z:$z})-[:INSTANCE_OF]->
                (b:Embodiment {id:$body, cm:$cm, deck:$deck, reach:$reach}),
                (r)-[:IN_ZONE]->(z)""",
                {"name": name, "body": body, "cm": cm, "deck": deck,
                 "reach": reach, "x": x, "z": z, "zone": zone},
            )
            for skill in skills:
                db.execute("MERGE (:Skill {id:$skill})", {"skill": skill})
                db.execute(
                    """MATCH (b:Embodiment {id:$body}), (s:Skill {id:$skill})
                    CREATE (b)-[:HAS_SKILL]->(s)""",
                    {"skill": skill, "body": body},
                )

        describe_lifting_skill(db)
        db.execute("""MATCH (r:Robot {id:'Jack'}), (s:Skill {id:'Fork'})
            CREATE (r)-[:MOUNTS]->(:Tool {id:'Fork carriage',online:true})-[:PROVIDES]->(s)""")
        if "Patch" in scene["starts"]:
            # Only the instrument mounted on the service wrist differs between these fixtures.
            driver = scene["service_kit"] == "driver"
            db.execute("""MATCH (r:Robot {id:'Patch'}), (w:Skill {id:'Service wrist'}),
                (t:Tool {id:'Fork carriage'})
                SET t.port_cm=53
                CREATE (op:Operation {id:'Reseat collar',ticks:4})-[:REQUIRES]->(w),
                (t)-[:RESTORED_BY]->(op)-[:USES_PORT]->(hex:Interface {id:'Hex collar'}),
                (driver:Instrument {id:'Hex driver',online:true})-[:FITS]->(hex),
                (probe:Instrument {id:'Inspection probe',online:true})-[:FITS]->(:Interface {id:'Test socket'})""")
            db.execute(
                """MATCH (r:Robot {id:'Patch'}), (i:Instrument {id:$instrument})
                CREATE (r)-[:MOUNTS]->(i)""",
                {"instrument": "Hex driver" if driver else "Inspection probe"},
            )
