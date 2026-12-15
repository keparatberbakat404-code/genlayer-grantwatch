# Deploy

Status: deployed on GenLayer Studionet on 2026-12-15, contract
0xF918C8b0C580866462b53638015baFdFBf219053. See `docs/DEPLOYED.md` for
the deployment record and smoke results. The steps below remain as the
redeploy procedure.

## 1. Run the local checks

```bash
python3 -m unittest discover -s tests -v   # 12 contract tests
```

## 2. Deploy the contract in GenLayer Studio

1. Open https://studio.genlayer.com and connect the builder wallet.
2. Create a new contract and paste the full contents of
   `contract/grant_watch.py`, including the first-line `Depends`
   runner header. Do not change the pinned runner hash.
3. Deploy. No constructor arguments.
4. Smoke test in Studio:
   - `register_claim("Acme Protocol", "Ship mainnet and publish the audit.", "https://example.com/roadmap", "2026-Q2")`
     returns 1.
   - `get_claim(1)` returns verdict PENDING and checks 0.
   - `check_claim(1)` returns one of CONFIRMED, CONTRADICTED, or
     UNVERIFIABLE after validator consensus. Against example.com the
     honest result is UNVERIFIABLE, since the page says nothing about
     the promise.
   - `get_history(1, 0, 50)` returns one entry with the verdict and
     the checker address.
   - `get_stats()` shows claims 1, checks 1, pending 0.
   - Registering with an `http://` or private-IP source URL is
     rejected.
5. Copy the deployed contract address into the README status section,
   this file, and `SUBMISSION.md`, replacing the placeholders. Record
   the network and chain id with the address.

## 3. Frontend

There is no frontend in this repository yet. The contract view methods
return JSON strings, so a static page only needs `list_ids`,
`get_claim`, `get_history`, and `get_stats` for reading, plus
`register_claim` and `check_claim` write calls for the two actions.
