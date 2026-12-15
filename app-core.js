// Pure registry logic for GrantWatch. No DOM, no network: unit-tested in
// Node (tests/app-core.test.mjs) and reused by the browser UI.
// In live mode the GenLayer contract is the source of truth and validators
// decide each verdict by fetching the source and evidence pages. This
// module mirrors the registry rules for demo mode and for client-side
// validation before a transaction is sent.

export const VERDICTS = ["CONFIRMED", "CONTRADICTED", "UNVERIFIABLE"];
export const UNCHECKED = "UNCHECKED";
export const CATEGORIES = ["Grant", "Roadmap", "Launch", "Treasury", "Partnership", "Other"];
export const LIMITS = { project: 80, promise: 600, url: 512, note: 500 };

export function validateUrl(url, label = "URL") {
  const text = String(url || "").trim();
  if (!text.startsWith("https://")) return `${label} must start with https://`;
  if (text.length > LIMITS.url) return `${label} is too long`;
  let host;
  try {
    host = new URL(text).hostname.toLowerCase();
  } catch {
    return `${label} is not a valid URL`;
  }
  if (!host.includes(".")) return `${label} host looks invalid`;
  if (host === "localhost" || host.endsWith(".local")) return `${label} must be a public host`;
  const parts = host.split(".");
  if (parts.length === 4 && parts.every((p) => /^\d+$/.test(p))) {
    const [a, b] = parts.map(Number);
    if (a === 0 || a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) {
      return `${label} must not be a private address`;
    }
  }
  return null;
}

export function validateClaimInput({ project, category, promise, sourceUrl, evidenceUrl, promisedBy }) {
  if (!String(project || "").trim()) return "Project must not be empty";
  if (String(project).trim().length > LIMITS.project) return "Project name is too long";
  if (!CATEGORIES.includes(category)) return "Category is not on the list";
  if (!String(promise || "").trim()) return "Promise must not be empty";
  if (String(promise).trim().length > LIMITS.promise) return "Promise is too long";
  const date = String(promisedBy || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return "Promised-by date must be a valid YYYY-MM-DD date";
  }
  return validateUrl(sourceUrl, "Source URL") || validateUrl(evidenceUrl, "Evidence URL");
}

export function createClaim(state, input, creator) {
  const error = validateClaimInput(input);
  if (error) throw new Error(error);
  const claim = {
    id: state.nextId,
    creator,
    project: input.project.trim(),
    category: input.category,
    promise: input.promise.trim(),
    sourceUrl: input.sourceUrl.trim(),
    evidenceUrl: input.evidenceUrl.trim(),
    promisedBy: input.promisedBy.trim(),
    status: "ACTIVE",
    verdict: UNCHECKED,
    checks: 0,
    lastCheckNote: "",
  };
  state.nextId += 1;
  state.claims.push(claim);
  return claim;
}

export function updateEvidence(state, id, evidenceUrl, caller) {
  const claim = findClaim(state, id);
  if (claim.creator !== caller) throw new Error("Only the claim creator can update its evidence");
  if (claim.status === "ARCHIVED") throw new Error("Claim is archived");
  const error = validateUrl(evidenceUrl, "Evidence URL");
  if (error) throw new Error(error);
  claim.evidenceUrl = evidenceUrl.trim();
  // A verdict judged the old evidence page, so it no longer applies.
  claim.verdict = UNCHECKED;
  claim.lastCheckNote = "";
  return claim;
}

export function applyVerdict(state, id, verdict, note = "") {
  if (!VERDICTS.includes(verdict)) throw new Error("Off-list verdict");
  const claim = findClaim(state, id);
  if (claim.status === "ARCHIVED") throw new Error("Claim is archived");
  claim.verdict = verdict;
  claim.checks += 1;
  claim.lastCheckNote = String(note || "").trim().slice(0, LIMITS.note);
  return claim;
}

export function archiveClaim(state, id, caller) {
  const claim = findClaim(state, id);
  if (claim.creator !== caller) throw new Error("Only the claim creator can archive it");
  claim.status = "ARCHIVED";
  return claim;
}

export function findClaim(state, id) {
  const claim = state.claims.find((x) => x.id === id);
  if (!claim) throw new Error("Claim not found");
  return claim;
}

export function computeStats(state) {
  const stats = {
    claims: state.claims.length,
    confirmed: 0, contradicted: 0, unverifiable: 0, unchecked: 0,
    checked: 0, confirmationRate: null,
  };
  for (const claim of state.claims) {
    if (claim.verdict === "CONFIRMED") stats.confirmed += 1;
    else if (claim.verdict === "CONTRADICTED") stats.contradicted += 1;
    else if (claim.verdict === "UNVERIFIABLE") stats.unverifiable += 1;
    else stats.unchecked += 1;
  }
  stats.checked = stats.confirmed + stats.contradicted + stats.unverifiable;
  const decided = stats.confirmed + stats.contradicted;
  if (decided > 0) stats.confirmationRate = Math.round((stats.confirmed / decided) * 100);
  return stats;
}

export function filterClaims(state, { query = "", verdict = "ALL", category = "ALL" } = {}) {
  const q = query.trim().toLowerCase();
  return state.claims.filter((claim) => {
    if (verdict !== "ALL" && claim.verdict !== verdict) return false;
    if (category !== "ALL" && claim.category !== category) return false;
    if (!q) return true;
    return `${claim.project} ${claim.promise} ${claim.category}`.toLowerCase().includes(q);
  });
}

export function sortClaims(claims, mode = "deadline") {
  const sorted = [...claims];
  if (mode === "newest") sorted.sort((a, b) => b.id - a.id);
  else if (mode === "project") sorted.sort((a, b) => a.project.localeCompare(b.project) || a.id - b.id);
  else sorted.sort((a, b) => a.promisedBy.localeCompare(b.promisedBy) || a.id - b.id);
  return sorted;
}

// Demo mode only. A real verdict comes from GenLayer validators fetching
// the source and evidence pages and reaching consensus. This deterministic
// rotation exists so the demo workflow can be exercised end to end, and the
// UI labels every verdict it produces as simulated.
export function simulateDemoVerdict(claim) {
  return VERDICTS[(claim.id + claim.checks) % VERDICTS.length];
}

export function seedState(creator) {
  const state = { nextId: 1, claims: [] };
  const samples = [
    {
      project: "Aurora Grants (sample)", category: "Grant",
      promise: "Round 4 grantees will be announced and paid within 30 days of the application deadline.",
      sourceUrl: "https://example.com/aurora/round-4-announcement",
      evidenceUrl: "https://example.com/aurora/round-4-results",
      promisedBy: "2026-11-30", verdict: "CONFIRMED",
      note: "Sample data: results page lists the grantees and payout transactions.",
    },
    {
      project: "Northloop Protocol (sample)", category: "Launch",
      promise: "Mainnet launches before the end of Q3, with the audited contracts published on launch day.",
      sourceUrl: "https://example.com/northloop/roadmap-q3",
      evidenceUrl: "https://example.com/northloop/status",
      promisedBy: "2026-09-30", verdict: "CONTRADICTED",
      note: "Sample data: status page still lists mainnet as upcoming after the deadline.",
    },
    {
      project: "Helios DAO (sample)", category: "Treasury",
      promise: "Quarterly treasury reports will be published within two weeks of each quarter end.",
      sourceUrl: "https://example.com/helios/governance-promise",
      evidenceUrl: "https://example.com/helios/reports",
      promisedBy: "2026-10-14", verdict: "UNVERIFIABLE",
      note: "Sample data: reports index is behind a login, so validators cannot read it.",
    },
    {
      project: "Cobalt Bridge (sample)", category: "Partnership",
      promise: "The Cobalt and Meridian integration goes live for all users this quarter.",
      sourceUrl: "https://example.com/cobalt/meridian-announcement",
      evidenceUrl: "https://example.com/cobalt/integrations",
      promisedBy: "2026-12-31", verdict: null, note: "",
    },
    {
      project: "Fernworks (sample)", category: "Roadmap",
      promise: "The mobile app ships with offline mode and open-source release notes.",
      sourceUrl: "https://example.com/fernworks/2026-roadmap",
      evidenceUrl: "https://example.com/fernworks/releases",
      promisedBy: "2027-03-31", verdict: null, note: "",
    },
  ];
  for (const sample of samples) {
    const { verdict, note, ...input } = sample;
    const claim = createClaim(state, input, creator);
    if (verdict) applyVerdict(state, claim.id, verdict, note);
  }
  return state;
}
