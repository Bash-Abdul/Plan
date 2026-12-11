# Notebook

A notebook belongs to one account. Its pages are nested under the owning notebook and ordered by creation date with a stable ID tie-breaker. Reads and writes include the account and parent identifiers. Deleting a notebook cascades its pages after confirmation. Search uses the page title and text extracted from validated document nodes. Lists and search are bounded.

The editor persists a document containing paragraphs, headings, lists, line breaks and supported formatting marks. The server checks structure, allowed attributes, depth and size before normalizing the document. Rendering uses the editor schema. It does not treat stored content as HTML.

An update includes the revision the editor last loaded. The repository compares that revision and increments it in one transaction. A stale write returns 409. The editor debounces typing, keeps one write in flight, and preserves newer changes for the next request. A failed save retains the draft in memory. Users can retry or explicitly load the saved revision. Navigation warns about an outstanding draft.
