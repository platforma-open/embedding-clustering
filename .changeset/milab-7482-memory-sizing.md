---
"@platforma-open/milaboratories.embedding-clustering": patch
"@platforma-open/milaboratories.embedding-clustering.workflow": patch
"@platforma-open/milaboratories.embedding-clustering.model": patch
"@platforma-open/milaboratories.embedding-clustering.ui": patch
"@platforma-open/milaboratories.embedding-clustering.kind": patch
---

- Clustering and cluster results request memory from the input size with no upper limit, and small inputs request less, so very large datasets no longer hit a fixed ceiling and small runs start sooner
- A step that runs out of memory now retries up to twice, each time with double the memory
- Small bug fixes and improvements
