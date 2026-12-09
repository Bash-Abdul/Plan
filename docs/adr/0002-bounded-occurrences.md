# ADR 0002 — Bounded, versioned recurrence

Accepted for Stage 3B. Calendar dates float without a timezone. Timed Calendar events store instants and a scheduling timezone. Recurring timed events preserve the local start time, timezone and elapsed duration. Use Temporal's compatible DST resolution for generated occurrences, moving a nonexistent local time forward and choosing the earlier instant for an ambiguous time. Reject ambiguous or nonexistent times entered manually.

Tasks, events and routines keep their own domain records. A series stores recurrence rules and dated effective windows. Generate occurrences only for a bounded request, and store explicit completion/skip exceptions. A series edit takes effect tomorrow in the relevant local calendar, and retirement ends future occurrences without deleting history. A new rule can generate distinct dates after the change. The series ID and date are stable occurrence identity. Step completions use step IDs. Series titles and current labels are not versioned.

Generating future rows on write would put a horizon into the persistent model and require maintenance work. Storing domain records in one polymorphic table would obscure ownership and domain relationships. Versioned schedule rules preserve meaningful history at the cost of a bounded expansion during reads.
