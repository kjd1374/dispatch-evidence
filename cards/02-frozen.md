# Frozen queue rule

In the frozen branch the supplier has stopped all writes for batch K7. Every in-flight request has settled, no retry is pending and the pause holds throughout review. All lines are eligible and no customer has cancelled. Only in this branch may the reviewer mark a line as a resend candidate when every consistent reconstruction puts it outside the queue.

If every reconstruction says accepted, skip the line. If the reconstructions disagree, ask about a specific line or hold it. If there are no reconstructions, stop the batch and reconcile the evidence. Empty evidence is never authority to act.

A candidate is a decision for this exercise only. This pack has no supplier connection, cannot place orders, and never transmits a retry.
