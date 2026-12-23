---
"@platforma-open/milaboratories.embedding-clustering": patch
"@platforma-open/milaboratories.embedding-clustering.workflow": patch
"@platforma-open/milaboratories.embedding-clustering.model": patch
"@platforma-open/milaboratories.embedding-clustering.ui": patch
"@platforma-open/milaboratories.embedding-clustering.kind": patch
---

Clustering and result processing now size memory from the input without a fixed ceiling. Small result sets need a smaller initial request. On supported queues, both steps can retry twice after an out-of-memory failure, doubling memory each time.
