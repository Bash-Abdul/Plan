# ADR 0005 — Unified read schedule

Accepted for Stage 4B. A bounded schedule service composes canonical account-owned data through domain services. Calendar and Today use it to represent activities without copying data. Writes go to the owning API. Date-only dates and timed instants retain their original meanings.

Duplicating records into Calendar would provide a single indexed feed but require synchronization, deletion handling and separate completion reconciliation. Joining directly across all domain tables would avoid duplicate records but leak persistence details and bypass domain recurrence and state rules. The composed read model is easier to keep correct. It runs multiple bounded reads and can show small differences between projections during concurrent edits.
