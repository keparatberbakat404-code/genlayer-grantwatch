# Portal submission: Projects

Category: Projects (20 to 4,000 pts). Contract deployed and smoke
tested on GenLayer Studionet, repository public, live app published.

Title: GrantWatch: a public accountability registry for grant and project promises

Description:
GrantWatch tracks whether grant recipients and projects kept their
public promises, on GenLayer. Anyone can register a claim: the project,
the promise it made, the public source page that should show whether
the promise was kept, and a deadline label. Anyone can then trigger a
check: validators independently fetch the source, judge the promise
against it with an LLM, and reach consensus on a single verdict,
CONFIRMED, CONTRADICTED, or UNVERIFIABLE. The promise is immutable once
registered, there is no edit or delete path, and every check is
appended to a public history with the checker address, so verdict
flips and repeated unverifiable results stay visible. Registry
statistics (claims, checks, confirmed, contradicted, unverifiable,
pending) are readable by anyone. One fairness rule is built into the
judging prompt: silence is not contradiction, so a source page that
simply does not mention a promise yields UNVERIFIABLE, never
CONTRADICTED. The contract is live on GenLayer Studionet with a first
claim registered and readable on chain.

Why GenLayer: deciding whether a messy real-world source page shows
that a promise written in plain language was kept is exactly what
Intelligent Contracts are for, and doing it without a central operator
deciding who kept their word is the whole point of the registry. The
contract treats the registered fields and the fetched page as untrusted
data, ignores instructions embedded in them, returns only a small
verdict label from its non-deterministic block, and validators re-run
the fetch-and-judge task and agree only on the same label, so consensus
never depends on matching free-text explanations.

Links:
- Repository: https://github.com/keparatberbakat404-code/genlayer-grantwatch
- Live app: https://rawcdn.githack.com/keparatberbakat404-code/genlayer-grantwatch/gh-pages/index.html
- Contract: 0xF918C8b0C580866462b53638015baFdFBf219053 on GenLayer
  Studionet (chain 61999), deploy tx
  0x1a798753ef2949671b88a82a87b9167fed8b404ad1babb72edcd616dbfdc4b9c;
  source at contract/grant_watch.py, deployment record in
  docs/DEPLOYED.md.

What is included: Intelligent Contract with pinned runner (single file,
no constructor arguments), 12 contract unit tests passing locally
(registration, all three verdicts, recheck by a second account, public
history, statistics, URL guards, validator disagreement), plus
architecture and deployment docs with the trust model and limits stated
plainly.
