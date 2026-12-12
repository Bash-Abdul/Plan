# User settings persistence

UsersService validates preferences, module membership and display labels. UsersRepository owns the account-keyed reads and writes. Missing settings are served as defaults without writes. Services request an atomic onboarding transaction, recording the first timestamp and filling absent module rows without overwriting prior choices. Module replacement writes the complete ordered list in stable lock order. There are no HTTP or schema changes in this refactor.

## Account data

`GET /api/v1/users/me/export` returns a versioned JSON attachment with account-scoped data and exact money amounts as strings. Collection and payload bounds fail the export as a whole. `DELETE /api/v1/users/me/account` requires the current password, the expected account header and the exact confirmation `DELETE`. The repository removes eligible queue jobs and provider ledger references before the account cascade. Browser session teardown stays scoped to the deleting account. See [technical privacy and retention](../../operations/privacy.md).
