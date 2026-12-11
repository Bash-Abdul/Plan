# ADR 0004 — Stage 4 domain data

Self-care activities use the existing Rules series and occurrence state. Routines keep their existing step completion records. Daily check-ins contain independent observations keyed by account and date.

Notebook pages store an allowlisted, bounded ProseMirror JSON document. The client uses Tiptap's React bindings. Persist a page revision and compare it when saving. In-flight saves are serialized, and a conflicting client needs to review its changes. Keeping HTML would require a larger sanitisation policy and would couple persistence to markup emitted by the editor.

Money uses integer minor units with the currency stored alongside each record and serialized amounts as decimal integer strings. Group totals by currency, without implicit conversion. Record paid bills as dated snapshots. Editing a plan or account currency affects new records and leaves historical amounts interpretable. Floating-point numbers would introduce rounding errors, and a mixed-currency sum would lack meaning.
