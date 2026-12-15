# Deployed

- Network: GenLayer Studionet, chain 61999, RPC https://studio.genlayer.com/api
- Contract: 0xF918C8b0C580866462b53638015baFdFBf219053
- Deploy tx: 0x1a798753ef2949671b88a82a87b9167fed8b404ad1babb72edcd616dbfdc4b9c
- Deployer: 0xde824722D4515661824727D3e457419d95d842A2
- Status at check: ACCEPTED, execution FINISHED_WITH_RETURN
- Constructor arguments: none
- Date: 2026-12-15

## Smoke test

- `register_claim` tx: 0xb32b3f19a172b78406e174eb8a6bea10da02eef89fd7c655a7e1c1a87495f519
  Status at check: ACCEPTED, execution FINISHED_WITH_RETURN.
  Sample claim: project "GenLayer Milestone Verifier", promise "Ship a
  public milestone verifier Intelligent Contract on GenLayer Studionet
  with a public repository.", source
  https://github.com/keparatberbakat404-code/genlayer-milestone-verifier,
  deadline label "2026-12".
- `get_claim(1)` returned id 1, verdict PENDING, checks 0, promise hash
  55fa5430, registrant 0xde824722D4515661824727D3e457419d95d842A2.
- `get_stats()` returned claims 1, checks 0, confirmed 0, contradicted 0,
  unverifiable 0, pending 1.

No `check_claim` was run in the smoke test, so claim 1 is still PENDING
and ready for a first public check.
