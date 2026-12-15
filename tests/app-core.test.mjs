import assert from "node:assert/strict";
import test from "node:test";
import {
  VERDICTS, seedState, createClaim, updateEvidence, applyVerdict,
  archiveClaim, computeStats, filterClaims, sortClaims,
  simulateDemoVerdict, validateUrl, validateClaimInput,
} from "../frontend/app-core.js";

const CREATOR = "watcher-1";
const INPUT = {
  project: "Aurora Grants",
  category: "Grant",
  promise: "Round 4 grantees will be announced and paid within 30 days.",
  sourceUrl: "https://example.com/aurora/announcement",
  evidenceUrl: "https://example.com/aurora/results",
  promisedBy: "2026-11-30",
};

test("seed state is a realistic mixed watchlist", () => {
  const stats = computeStats(seedState(CREATOR));
  assert.deepEqual(stats, {
    claims: 5, confirmed: 1, contradicted: 1, unverifiable: 1,
    unchecked: 2, checked: 3, confirmationRate: 50,
  });
});

test("central workflow: register, check, update evidence, re-check", () => {
  const state = { nextId: 1, claims: [] };
  const claim = createClaim(state, INPUT, CREATOR);
  assert.equal(claim.verdict, "UNCHECKED");
  assert.equal(claim.status, "ACTIVE");

  applyVerdict(state, claim.id, "UNVERIFIABLE", "Results page was blank.");
  assert.equal(claim.checks, 1);

  updateEvidence(state, claim.id, "https://example.com/aurora/results-v2", CREATOR);
  assert.equal(claim.verdict, "UNCHECKED", "stale verdict cleared with new evidence");
  assert.equal(claim.lastCheckNote, "");

  applyVerdict(state, claim.id, "CONFIRMED");
  assert.equal(claim.checks, 2);
  assert.equal(computeStats(state).confirmationRate, 100);
});

test("only the creator can update evidence or archive", () => {
  const state = seedState(CREATOR);
  assert.throws(
    () => updateEvidence(state, 4, "https://example.com/x", "someone-else"),
    /Only the claim creator/,
  );
  assert.throws(() => archiveClaim(state, 4, "someone-else"), /Only the claim creator/);
});

test("archived claim cannot be checked or given new evidence", () => {
  const state = seedState(CREATOR);
  archiveClaim(state, 4, CREATOR);
  assert.throws(() => applyVerdict(state, 4, "CONFIRMED"), /archived/);
  assert.throws(
    () => updateEvidence(state, 4, "https://example.com/x", CREATOR),
    /archived/,
  );
});

test("off-list verdict and unknown claim are rejected", () => {
  const state = seedState(CREATOR);
  assert.throws(() => applyVerdict(state, 4, "PROBABLY"), /Off-list/);
  assert.throws(() => applyVerdict(state, 999, "CONFIRMED"), /not found/);
});

test("claim input validation: fields, category, and date", () => {
  assert.equal(validateClaimInput(INPUT), null);
  assert.match(validateClaimInput({ ...INPUT, project: " " }), /Project/);
  assert.match(validateClaimInput({ ...INPUT, promise: "" }), /Promise/);
  assert.match(validateClaimInput({ ...INPUT, category: "Vibes" }), /Category/);
  assert.match(validateClaimInput({ ...INPUT, promisedBy: "30 Nov 2026" }), /date/);
  assert.match(validateClaimInput({ ...INPUT, promisedBy: "2026-13-40" }), /date/);
  assert.throws(() => createClaim({ nextId: 1, claims: [] }, { ...INPUT, project: "" }, CREATOR));
});

test("url guards reject non-public and non-https pages", () => {
  for (const bad of [
    "http://example.com", "https://localhost/x", "https://127.0.0.1/x",
    "https://192.168.0.1/x", "https://10.1.2.3/x", "https://172.16.0.9/x",
    "https://intranet.local/x", "not a url", "",
  ]) {
    assert.ok(validateUrl(bad), bad);
  }
  assert.equal(validateUrl("https://example.com/ok"), null);
  assert.match(validateUrl("http://example.com", "Source URL"), /Source URL/);
});

test("filter by verdict, category, and search text", () => {
  const state = seedState(CREATOR);
  assert.equal(filterClaims(state, { verdict: "CONFIRMED" }).length, 1);
  assert.equal(filterClaims(state, { verdict: "UNCHECKED" }).length, 2);
  assert.equal(filterClaims(state, { category: "Treasury" }).length, 1);
  assert.equal(filterClaims(state, { query: "mainnet" }).length, 1);
  assert.equal(filterClaims(state, { query: "SAMPLE" }).length, 5);
  assert.equal(filterClaims(state, { query: "nope" }).length, 0);
  assert.equal(
    filterClaims(state, { verdict: "UNCHECKED", category: "Grant" }).length, 0,
  );
});

test("sort by deadline, newest, and project without mutating input", () => {
  const state = seedState(CREATOR);
  const byDeadline = sortClaims(state.claims, "deadline");
  assert.equal(byDeadline[0].promisedBy, "2026-09-30");
  assert.equal(byDeadline.at(-1).promisedBy, "2027-03-31");
  assert.equal(sortClaims(state.claims, "newest")[0].id, 5);
  assert.equal(sortClaims(state.claims, "project")[0].project, "Aurora Grants (sample)");
  assert.equal(state.claims[0].id, 1, "original order untouched");
});

test("confirmation rate ignores unverifiable and unchecked claims", () => {
  const state = { nextId: 1, claims: [] };
  assert.equal(computeStats(state).confirmationRate, null);
  const a = createClaim(state, INPUT, CREATOR);
  applyVerdict(state, a.id, "UNVERIFIABLE");
  assert.equal(computeStats(state).confirmationRate, null);
  const b = createClaim(state, { ...INPUT, project: "Other" }, CREATOR);
  applyVerdict(state, b.id, "CONTRADICTED");
  assert.equal(computeStats(state).confirmationRate, 0);
});

test("demo verdict simulation is deterministic and always on-list", () => {
  const state = seedState(CREATOR);
  for (const claim of state.claims) {
    const verdict = simulateDemoVerdict(claim);
    assert.ok(VERDICTS.includes(verdict));
    assert.equal(simulateDemoVerdict(claim), verdict);
  }
});
