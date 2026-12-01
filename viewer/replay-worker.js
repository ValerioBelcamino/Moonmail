// The static site runs each inspection in a fresh, disposable Relate database.
import init, { RelateDb } from "./engine/relate.js";

function execute(db, statement, params) {
  const result = JSON.parse(db.execute(statement, JSON.stringify(params)));
  if (result.error) throw Error(result.error.message ?? result.error);
  return result.rows.map(row => Object.fromEntries(result.columns.map(column => [column, row[column]])));
}

function eventRows(question, event) {
  if (question === "facts") {
    return Object.entries(event.proof.state).sort(([a], [b]) => a.localeCompare(b))
      .map(([fact, value]) => ({ fact, value }));
  }
  if (question === "actions") {
    return event.planGraph.nodes.map(n => ({ action: n.uid, actor: n.actor, status: n.state }));
  }
  const { operators, world, loading_equipment_by_required_cargo: cargo } = event.modelInput;
  const equipment = Object.assign({}, ...Object.values(cargo ?? {}));
  return Object.entries(operators).map(([operation, spec]) => ({
    operation,
    candidates: Object.keys(spec.eligible_and_approach).sort().join(", ") || "None",
    unmet_at_read: Object.entries(spec.requires).filter(([key, value]) => world[key] !== value)
      .map(([key, value]) => `${key}=${value} (now ${world[key]})`).join(", ") || "All guards met",
    ...(cargo && { loading_equipment: equipment[operation] ?? "—" }),
  }));
}

function readStatement(value) {
  const statement = value.trim().replace(/;$/, "").trim();
  const code = statement.replace(/'(?:\\.|''|[^'\\])*'|"(?:\\.|""|[^"\\])*"|`(?:``|[^`])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, " ");
  if (!/^\s*(?:OPTIONAL\s+)?MATCH\b/i.test(code) || !/\bRETURN\b/i.test(code) ||
      /;|\b(?:CALL|USE|CREATE|MERGE|DELETE|SET|REMOVE|DROP|FOREACH|LOAD\s+CSV)\b/i.test(code)) {
    throw Error("Enter one read-only MATCH query with a RETURN clause.");
  }
  return statement;
}

self.onmessage = async ({ data: { reel, tick, question, statement } }) => {
  let db;
  try {
    const response = await fetch("./episodes/" + encodeURIComponent(reel) + ".graph.json");
    if (!response.ok) throw Error("The recorded graph could not be loaded.");
    const graph = await response.json();
    await init();
    db = new RelateDb();
    execute(db, graph.create, graph.params);
    const query = question ? graph.questions[question] : readStatement(statement);
    const bindings = query.includes("$tick") ? { tick } : {};
    let rows = execute(db, query, bindings);
    let event_tick = null;
    if (rows.length && ["facts", "actions", "candidates"].includes(question)) {
      const event = JSON.parse(rows[0].data);
      event_tick = event.tick;
      rows = eventRows(question, event);
    }
    const truncated = !question && rows.length > 100;
    const notes = question === "candidates" && graph.equipment_notes?.[event_tick];
    self.postMessage({ database: reel + ".rl", query, bindings, event_tick,
      ...(notes && { equipment_notes: notes }),
      rows: truncated ? rows.slice(0, 100) : rows, truncated });
  } catch (error) {
    self.postMessage({ error: error.message || String(error) });
  } finally {
    db?.free();
  }
};
