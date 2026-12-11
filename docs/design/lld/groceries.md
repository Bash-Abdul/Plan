# Groceries

Shopping lists belong to an account. An item belongs to a single list and has a stable ID, title, optional user-defined category, decimal quantity and optional unit. List deletion cascades its items. Account and parent list locks bound additions, serialize reordering and protect copies. Copying a list clones its items as unpurchased.

List CRUD uses `/groceries/lists`; item CRUD, purchase and ordering use nested list routes. Limits are 50 lists and 100 items per list. Reorder requests carry the complete item ID order and reject stale or foreign IDs.

`/groceries/meals` uses date-only values, with undated records as saved meals. Weekly reads span seven days. Copying the previous week deduplicates on account, date, meal slot and title and respects the per-day write cap.

The list summary returns purchased and total item counts together. The shopping editor shows the quantity and preserves stored unit and category values when editing existing items.
