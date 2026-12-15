import {
  seedState, createClaim, updateEvidence, applyVerdict, archiveClaim,
  computeStats, filterClaims, sortClaims, simulateDemoVerdict,
} from "./app-core.js";
import { CONTRACT_ADDRESS, CHAIN_NAME } from "./config.js";

const CREATOR = "demo-watcher";
const KEY = "grantwatch-state-v1";
const LIVE = Boolean(CONTRACT_ADDRESS);

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY));
    if (parsed && Array.isArray(parsed.claims) && Number.isInteger(parsed.nextId)) return parsed;
  } catch {
    // Corrupt or unavailable storage: fall through to the sample registry.
  }
  return seedState(CREATOR);
}

let state = loadState();
const $ = (id) => document.getElementById(id);
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the in-memory registry still works.
  }
};
const esc = (s) => String(s).replace(/[&<>\"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

if (LIVE) {
  const badge = $("mode-badge");
  badge.textContent = `Live: ${CHAIN_NAME} ${CONTRACT_ADDRESS.slice(0, 10)}...`;
  badge.classList.add("live");
  $("demo-banner").textContent =
    "Live mode: checks are decided by GenLayer validator consensus on the " +
    "deployed contract, not in this page. The table below is still the " +
    "local demo registry until wallet wiring reads claims from chain.";
}

function renderStats() {
  const stats = computeStats(state);
  const rate = stats.confirmationRate === null ? "n/a" : `${stats.confirmationRate}%`;
  $("stats").innerHTML = [
    ["Claims tracked", stats.claims],
    ["Confirmed", stats.confirmed],
    ["Contradicted", stats.contradicted],
    ["Unverifiable", stats.unverifiable],
    ["Unchecked", stats.unchecked],
    ["Confirmation rate", rate],
  ].map(([label, value]) =>
    `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`).join("");
}

function claimRow(claim) {
  const archived = claim.status === "ARCHIVED";
  const verdictLabel = LIVE || claim.checks === 0
    ? claim.verdict
    : `${claim.verdict} (simulated)`;
  return `
    <tr class="${archived ? "archived" : ""}">
      <td>
        <span class="project">#${claim.id} ${esc(claim.project)}</span><br>
        <span class="category">${esc(claim.category)}</span>
        ${archived ? '<br><span class="checks">Archived</span>' : ""}
      </td>
      <td>
        <p class="promise">${esc(claim.promise)}</p>
        <p class="links">
          Source: <a href="${esc(claim.sourceUrl)}" target="_blank" rel="noopener">${esc(claim.sourceUrl)}</a><br>
          Evidence: <a href="${esc(claim.evidenceUrl)}" target="_blank" rel="noopener">${esc(claim.evidenceUrl)}</a>
        </p>
        ${claim.lastCheckNote ? `<p class="note">${esc(claim.lastCheckNote)}</p>` : ""}
      </td>
      <td class="checks">${esc(claim.promisedBy)}</td>
      <td>
        <span class="verdict ${esc(claim.verdict)}">${esc(verdictLabel)}</span><br>
        <span class="checks">${claim.checks} check${claim.checks === 1 ? "" : "s"}</span>
      </td>
      <td>
        <div class="row-actions">
          <button data-action="check" data-id="${claim.id}" ${archived ? "disabled" : ""}>
            ${LIVE ? "Check on-chain" : "Check (demo)"}
          </button>
          <input id="evidence-${claim.id}" type="url" placeholder="New evidence URL (https)"
            aria-label="New evidence URL for claim ${claim.id}" ${archived ? "disabled" : ""}>
          <button class="secondary" data-action="evidence" data-id="${claim.id}" ${archived ? "disabled" : ""}>Update evidence</button>
          <button class="secondary" data-action="archive" data-id="${claim.id}" ${archived ? "disabled" : ""}>Archive</button>
        </div>
      </td>
    </tr>`;
}

function render() {
  renderStats();
  const claims = sortClaims(filterClaims(state, {
    query: $("search").value,
    verdict: $("verdict-filter").value,
    category: $("category-filter").value,
  }), $("sort").value);
  $("claim-rows").innerHTML = claims.map(claimRow).join("");
  $("empty-state").hidden = claims.length > 0;
  save();
}

$("create-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  try {
    createClaim(state, data, CREATOR);
    event.target.reset();
    $("create-error").textContent = "";
    render();
  } catch (err) {
    $("create-error").textContent = err.message;
  }
});

for (const id of ["search"]) $(id).addEventListener("input", render);
for (const id of ["verdict-filter", "category-filter", "sort"]) {
  $(id).addEventListener("change", render);
}

$("claim-rows").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  try {
    if (button.dataset.action === "check") {
      if (LIVE) {
        alert(
          `Live mode: call check_claim(${id}) on contract ${CONTRACT_ADDRESS} ` +
          `(${CHAIN_NAME}) in GenLayer Studio. Validators fetch the source and ` +
          "evidence pages and decide the verdict by consensus, not in this page.",
        );
        return;
      }
      const claim = state.claims.find((x) => x.id === id);
      applyVerdict(
        state, id, simulateDemoVerdict(claim),
        "Demo check: simulated locally, no validators ran.",
      );
    } else if (button.dataset.action === "evidence") {
      updateEvidence(state, id, $("evidence-" + id).value, CREATOR);
    } else if (button.dataset.action === "archive") {
      archiveClaim(state, id, CREATOR);
    }
    render();
  } catch (err) {
    alert(err.message);
  }
});

render();
