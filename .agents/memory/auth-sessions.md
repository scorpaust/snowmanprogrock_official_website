---
name: Shared admin sessions
description: Why backoffice login sessions must be shared through PostgreSQL in production.
---

Admin and customer sessions must use a shared persistent store; never rely on the default in-process session store.

**Why:** Production can route consecutive requests to different application instances. A login stored only in one instance's memory caused authenticated backoffice operations to fail intermittently with HTTP 401.

**How to apply:** Preserve the PostgreSQL session store when changing authentication or deployment configuration. A successful login should be explicitly saved before responding.