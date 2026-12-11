// The board's track filter: the five live tracks, "For you" for people who picked some, and URLs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FOR_YOU, DEFAULTS, filterRoles, parseParams, toQuery } from "../../src/app/grind/lib/filters.js";
import { BOARD_TRACKS, livePicks } from "../../src/lib/grind/fields.js";

const role = (track, i) => ({ id: `${track}-${i}`, track, tier: "B", regions: ["Canada"], season: "Summer 2027", seen: 0, company: "Co", title: "Intern", location: "" });
const ROLES = ["swe", "swe", "pm", "data", "quant", "hardware"].map(role);
const opts = { now: 1, since: null, isApplied: () => false };

test("the board has five live tracks, in filter order", () => {
  assert.deepEqual(BOARD_TRACKS.map((t) => t.id), ["swe", "pm", "data", "quant", "hardware"]);
  assert.deepEqual(livePicks(["finance", "quant", "swe"]), ["quant", "swe"]);
  assert.deepEqual(livePicks(undefined), []);
});

test("?track= accepts every live track; For you only for someone with picks", () => {
  for (const t of ["swe", "pm", "data", "quant", "hardware", "all"]) assert.equal(parseParams({ track: t }).track, t);
  assert.equal(parseParams({ track: "finance" }).track, "all");
  assert.equal(parseParams({ track: FOR_YOU }).track, "all");
  assert.equal(parseParams({}, FOR_YOU).track, FOR_YOU);
  assert.equal(parseParams({ track: "all" }, FOR_YOU).track, "all");
  assert.equal(parseParams({ track: FOR_YOU }, FOR_YOU).track, FOR_YOU);
});

test("the URL leaves out whichever track is the person's default", () => {
  assert.equal(toQuery({ ...DEFAULTS, track: "all" }), "");
  assert.equal(toQuery({ ...DEFAULTS, track: "quant" }), "?track=quant");
  assert.equal(toQuery({ ...DEFAULTS, track: FOR_YOU }, FOR_YOU), "");
  assert.equal(toQuery({ ...DEFAULTS, track: "all" }, FOR_YOU), "?track=all");
});

test("For you shows only the picked tracks; a single track shows only itself", () => {
  const ids = (f, picks) => filterRoles(ROLES, { ...DEFAULTS, ...f }, { ...opts, picks }).map((r) => r.track);
  assert.deepEqual(ids({ track: FOR_YOU }, ["data", "quant"]), ["data", "quant"]);
  assert.deepEqual(ids({ track: "hardware" }), ["hardware"]);
  assert.equal(ids({ track: "all" }).length, 6);
  assert.deepEqual(ids({ track: FOR_YOU }, []), []);
});
