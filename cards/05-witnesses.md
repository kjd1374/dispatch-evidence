# Opposite witnesses for S01

Two possible supplier ledgers for exactly the same totals are

- W1 accepts S01, S05, S07, S09, S12 and S13.
- W2 accepts S02, S04, S07, S09, S12 and S13.

Swap the first two waves' choices of docks 1 and 2. All eight totals remain fixed. Resending S01 is a duplicate under W1. Skipping it would leave a unit missing under W2. Both claims about the totals survive a perfect integrity check.

A decision host can return the two ledgers as a certificate of ambiguity. It should ask for the minimum extra evidence that resolves the decision the user actually needs. A single direct check of S01 settles S01, even though it cannot identify the entire ledger.
