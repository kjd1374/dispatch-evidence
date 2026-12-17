# Dispatch register for batch K7

A store transmitted thirteen distinct unit orders at 14:00. Its acknowledgement was lost. Every line belongs to one packing wave (rows A–D) and one dock (columns 1–4). A line either entered the supplier's queue once or did not enter. The supplier returned two sets of exact counts at 14:05. The row totals and column totals count the same acceptances.

```json
{
  "batch": "K7",
  "cutoff": "14:05",
  "grid": [
    ["S01", "S02", "S03", null],
    ["S04", "S05", "S06", "S07"],
    [null, null, "S08", "S09"],
    ["S10", "S11", "S12", "S13"]
  ],
  "waves": [1, 2, 1, 2],
  "docks": [1, 1, 1, 3]
}
```

Null marks a combination that was never submitted. The thirteen slips represent thirteen units. An accepted total of six leaves seven unaccepted. It does not identify the seven slips. A count by dock is not a second order feed.
