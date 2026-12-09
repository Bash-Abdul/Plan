# User settings persistence

UsersService validates preferences, module membership and display labels. UsersRepository owns the account-keyed reads and writes. Missing settings are served as defaults without writes. Services request an atomic onboarding transaction, recording the first timestamp and filling absent module rows without overwriting prior choices. Module replacement writes the complete ordered list in stable lock order. There are no HTTP or schema changes in this refactor.
