# GrantWatch

A public accountability registry for grant and project promises, built on
GenLayer. Anyone can register a claim: which project promised what, the
public source page that should show whether the promise was kept, and a
deadline label such as "2026-Q2". Anyone can then trigger a check.
GenLayer validators independently fetch the source, judge the promise
against it with an LLM, and reach consensus on one verdict: CONFIRMED,
CONTRADICTED, or UNVERIFIABLE. Every check is appended to a public
history, and registry statistics are readable by anyone.

Grant programs announce milestones in blog posts, roadmaps, and forum
threads, and then nobody tracks them in one place. GrantWatch is that
place: a promise registered here cannot be quietly edited, softened, or
deleted afterwards, and its verdict history stays visible even when the
verdict flips.

## The central workflow

1. Register claim: project name, promise text, source URL, deadline
   label. The promise is stored with a hash and is immutable. There is
   no edit, no evidence re-submission, and no retire function, by
   design: the registrant does not own the claim.
2. Check: anyone calls `check_claim(id)`. Validators fetch the source
   page, treat the project name, promise, deadline label, and page
   content as untrusted data (instructions embedded in any of them are
   ignored), and agree on a single verdict label.
3. Recheck: anyone can check again later, for example after the deadline
   passes or the source page updates. The new verdict replaces the
   current one, and the full history of past verdicts, with the checker
   address for each, stays public through `get_history`.
4. Read: `get_claim`, `list_ids`, `get_history`, and `get_stats` are
   view methods returning JSON strings, so any dashboard can render the
   registry without trusting an off-chain indexer.

One rule matters for fairness: silence is not contradiction. If the
source page simply does not mention the promise, the verdict is
UNVERIFIABLE, not CONTRADICTED. CONTRADICTED requires the source to
clearly show the promise was not kept, was cancelled, or the opposite
happened. A project is never marked as breaking a promise just because
one page did not mention it.

## Why this needs GenLayer

The hard part is not storing a list of promises. It is deciding, in a
way no single party controls, whether a messy real-world source page (a
roadmap, a changelog, a dashboard, a forum post) shows that a promise
written in plain language was kept. That is exactly the Intelligent
Contract pattern: web access plus LLM judgment plus the Equivalence
Principle. The contract returns only a small verdict label from its
non-deterministic block, and the validator function re-runs the
fetch-and-judge task and agrees only on the same label, which is what
makes consensus reliable. A normal smart contract cannot fetch the page
or read it; a centralized tracker can, but then its operator decides
who kept their promises. GrantWatch removes that operator.

## Contract API

Write methods:

- `register_claim(project, promise, source_url, deadline_label) -> u256`
  Registers a claim and returns its id, starting at 1. Limits: project
  120 chars, promise 1000 chars, source URL 512 chars, deadline label
  80 chars. The source URL must be https on a public host.
- `check_claim(claim_id) -> str`
  Runs validator consensus and returns CONFIRMED, CONTRADICTED, or
  UNVERIFIABLE. Appends one entry to the claim history.

View methods, all returning JSON strings:

- `get_claim(claim_id)`: one claim record with project, promise,
  promise hash, source URL, deadline label, current verdict (PENDING
  before the first check), check count, registrant, and last checker.
- `get_history(claim_id, offset, limit)`: past checks in order, each
  with check number, verdict, checker address, and source URL. Limit is
  capped at 50 per call.
- `list_ids(offset, limit)`: claim ids for pagination, capped at 50.
- `get_stats()`: claims, checks, confirmed, contradicted, unverifiable,
  and pending counts. Verdict counts count checks, so a claim checked
  three times contributes three verdicts; pending counts claims never
  checked.

## Repository layout

- `contract/grant_watch.py`: the Intelligent Contract, single file,
  pinned py-genlayer runner.
- `tests/`: contract unit tests in Python, with a GenLayer SDK stub so
  the logic runs under plain CPython.
- `docs/ARCHITECTURE.md`: design decisions and trust model.
- `docs/DEPLOY.md`: deploy in GenLayer Studio and smoke test.
- `docs/DEPLOYED.md`: deployed address, transactions, and smoke results.
- `frontend/`: static frontend, configured for the deployed contract.
- `SUBMISSION.md`: draft Portal submission text.

## Run the tests

```bash
python3 -m unittest discover -s tests -v
```

12 tests cover registration, all three verdicts, rechecking by a second
account with verdict flips, public history and its pagination,
statistics, bad source URLs, length guards, unknown claims, off-list
model verdicts, and validator disagreement writing nothing.

## Status

Deployed on GenLayer Studionet (chain 61999) on 2026-12-15.

- Contract: `0xF918C8b0C580866462b53638015baFdFBf219053`
- Deploy tx: `0x1a798753ef2949671b88a82a87b9167fed8b404ad1babb72edcd616dbfdc4b9c`
- Smoke test: claim 1 registered and read back as PENDING with
  `get_stats()` showing 1 claim and 1 pending. Details in
  `docs/DEPLOYED.md`.

Contract and tests are complete and passing locally, and the frontend
in `frontend/` is configured for the deployed contract. The repository
and live app links in `SUBMISSION.md` are still placeholders.
