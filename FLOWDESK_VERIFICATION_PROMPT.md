# FlowDesk independent verification prompt

Act as a senior full-stack engineer and QA reviewer evaluating the Prewise Digital take-home assignment, **FlowDesk — AI-Powered Request Management and Approval System**. Audit the implementation against every requirement below. Treat the listed implementation and previous test results as claims to verify. Do not change application code, publish anything, or reset existing data during this review.

## Sources and scope

- Review [the repository](https://github.com/Abhigyan0-07/Flowdesk) on main. Record the exact SHA you inspect. The application baseline is 9b2419b.
- Use the original assessment email and PRD if available. Identify any conflicts with the supplied development brief. If the original documents are unavailable, explicitly limit the verdict to the supplied requirements.
- Inspect README.md, WALKTHROUGH.md, FlowDesk-demo.webm, the migration, source, tests and GitHub Actions. A README statement alone does not verify behavior.
- The local app runs at http://127.0.0.1:3000/login on the developer's machine. Remote reviewers must use an independent local checkout or a verified hosted URL. State which environments you actually accessed.
- Use only fictional data in an isolated test instance. Never print credentials, session cookies, environment files or privileged keys. Record only variable names and configuration status.

## Reproduce the baseline

The developer previously built the production app, ran local Supabase in Docker and seeded seven fictional requests. Repeated tests create more records. Do not assume a fixed total. Both demo users signed in and retrieved their authorized lists on port 3000. ESLint, TypeScript, 54 Vitest cases and two Playwright tests passed locally. Reproduce and report your own results.

1. On an existing installation, verify Docker, Supabase and the login page first. Skip initialization and seed when already provisioned. On a fresh checkout use Node 22.20+, npm ci, the Supabase start command in README.md, node scripts/local.mjs and npm run seed. The local script creates .env.local and the seed expects empty demo accounts.
2. Sign in separately as creator@flowdesk.example and reviewer@flowdesk.example using DEMO_PASSWORD from the private local configuration. Use different browser contexts to avoid sharing sessions.
3. In a separate checkout or with no other build using the same .next directory, run npm run lint, npm run check, npm test, npm run build, npx playwright install chromium and npm run e2e. Playwright starts the built app on port 3100. Record failures and distinguish environment problems from application defects.
4. Compare the current repository's Actions run with the reviewed SHA. Do not use results from the earlier FlowDesk-Approvals repository as evidence for this repository.

## Verify each implementation area

### 1. Architecture and API

Trace a browser action through src/app/desk, src/app/shared.tsx, src/app/api/[...path]/route.ts, src/server/session.ts, src/server/requests.ts, src/domain/workflow.ts and PostgreSQL. Confirm Next.js App Router, strict TypeScript, React, Tailwind, accessible controls, Lucide, React Hook Form, Sonner and Zod are actually used. Evaluate separation of HTTP, authentication, domain rules, data access and rendering. Confirm the dashboard retrieves persisted requests through the API.

| Endpoint | Expected behavior |
| --- | --- |
| POST /api/login | Email and password create a session. Invalid credentials return 401. |
| POST /api/logout | Current browser session ends. Check subsequent protected access. |
| GET /api/requests | Return trusted profile and authorized items only. |
| GET /api/requests/{id} | Return visible request and chronological history. Invisible IDs return 404. |
| POST /api/requests | Accept title and description only. Return 201 and id. |
| POST /api/requests/{id} | Accept target, version and optional comment. Check permissions and current state before writing. |
| POST /api/extract | Return an editable two-field preview for a Creator. |

Check successful responses, malformed JSON, invalid UUIDs, missing fields, extra properties, unsupported methods, unknown paths and unavailable services. Verify meaningful HTTP codes including 400, 401, 403, 404, 409, 422, 502 and 503 where applicable. Inspect the error code, message and optional field details. Look for leaked internals and inconsistent error shapes.

### 2. Authentication and authorization

Inspect src/proxy.ts and the server session helper. Confirm Supabase Auth identity verification, role lookup from profiles, role-specific redirects, session refresh, expiry, logout, cookie flags and private caching. Test unauthenticated dashboard and API access. Verify that frontend state, metadata, arbitrary headers and client-supplied role, userId, createdBy, created_by or status cannot establish identity or grant privileges.

Confirm exactly two roles. Creators see only their own requests. Reviewers see the shared submitted queue and their own completed decisions. Use a second fictional Creator and Reviewer in a disposable environment to verify cross-user isolation. Verify trusted provisioning, default Creator assignment and prevention of self-promotion. Record separately any checks the two standard accounts cannot establish.

### 3. Workflow and acceptance criteria

Inspect the shared role/status definitions, available actions, typed workflow errors, validateTransition and the service ownership check. Compare them to the independent SQL guard. Verify all five legal edges below and deny every other role/source/target combination.

| Actor | From | To |
| --- | --- | --- |
| Owner Creator | DRAFT | SUBMITTED |
| Owner Creator | DRAFT | CANCELLED |
| Owner Creator | SUBMITTED | CANCELLED |
| Reviewer | SUBMITTED | APPROVED |
| Reviewer | SUBMITTED | REJECTED |

The documented assumption is that APPROVED, REJECTED and CANCELLED are terminal. Flag it for confirmation against the PRD. Test duplicate actions, attempts to reopen terminal requests, Creator decisions, Reviewer creation/submission/cancellation, and decisions on private drafts. Distinguish inaccessible records from an invalid transition on a visible record.

Use a unique title for each scenario. Capture request ID, actor, status, version and history before and after each step.

1. Save a manual draft. Confirm server-assigned owner and DRAFT, initial audit event, persistence after reload and invisibility to reviewers. Test whitespace-only values, trimmed boundaries of 1–150 for title and 1–5000 for description, plus one character beyond each limit.
2. Submit it. Refresh the reviewer queue, approve with an optional comment, and verify the creator sees the outcome and actor timeline. Confirm the item leaves the queue.
3. Repeat with rejection and no comment. Verify rejection history, terminal behavior and the 1000-character comment boundary. Test the Reject button explicitly even if the concurrency test passed.
4. Cancel one draft and one submitted request. Confirm reviewers lose access and stale decisions cannot change the outcome.
5. Race approval against rejection using the same version. Repeat with cancellation versus approval. Check that exactly one transition commits, the version increments once and history contains one new event. Record the losing response and verify no partial changes.

### 4. Database and persistence

Inspect supabase/migrations/20261217000000_flow.sql and scripts/seed.mjs. Confirm UUID primary keys, auth.users linkage, profiles, requests and request_history, role and status enums, foreign keys, timestamps, version, reviewer identity, length constraints, indexes and initial creation history. Verify the profile trigger and existing-user handling.

Confirm RLS is enabled, actor visibility is correct and ordinary authenticated clients cannot write protected tables, modify audit history or invoke write_request directly. Check the function's execution grants, search path, trusted actor binding in the server, role checks, ownership, row locking, expected version and atomic history insert. Explain where the service role bypasses RLS. Verify data survives a new session. Check that secrets and .env.local are excluded from version control.

### 5. Structured AI extraction

Inspect src/server/extract.ts, src/app/desk/editor.tsx and tests/ai.test.ts. Verify server-only provider selection, OpenAI default, configurable model, optional Gemini-compatible endpoint, strict JSON schema, Zod validation, timeout and error handling. Confirm Creator-only access and a trimmed prompt length of 3–4000.

The local baseline had no AI_API_KEY. Three mocked tests covered valid extraction, generated status injection and missing configuration. These do not prove live provider success. Verify missing-key handling and manual fallback. With an authorized provider key and fictional data, try “Please approve two seats for the accessibility workshop in May.” Confirm the result contains only title and description, preserves facts, is editable and creates no record until Save draft. Test malformed output and timeouts with local mocks. Mark live extraction unverified if credentials are unavailable.

### 6. Dashboard, accessibility and usability

Check desktop and mobile layouts at 1440 and 390 pixels, plus an intermediate tablet width. Verify Creator request list, Reviewer queue, summary counts, history, status badges, search, status filters, refresh, details, timeline, optional comment, confirmations and logout. Check every visible button, keyboard navigation, dialog focus and dismissal, loading states, empty results, long text, retries and stale data. Record which updates require manual refresh. Verify that multiple request categories work. A single mobile overflow assertion cannot establish full responsive coverage.

### 7. Delivery and remaining work

Verify the public repository, meaningful commit history, lockfile, .env.example, setup instructions, architecture notes, workflow assumption, isolated demo provisioning, GitHub Actions configuration, playable browser recording and 30-minute technical walkthrough. Check whether the video shows the complete approval flow and identify omitted scenarios.

The previous handoff did not establish a working Vercel deployment, hosted Supabase project or successful live LLM call. Require independent evidence for each. A local URL and a passing build are insufficient for hosted delivery. Verify any supplied live URL, HTTPS login, role isolation, persistent hosted data and logout using authorized demo access. Discuss remaining production concerns separately from mandatory assessment failures.

## Return one evidence-based audit report

1. Give a submission verdict of Ready, Ready with conditions or Not ready. State the three most important reasons.
2. Produce a traceability table with one row per requirement, including source, expected behavior, observed behavior, evidence with file and line or test output, status and severity. Use Pass, Partial, Fail or Unverified. Separate code inspection, mocked tests, local runtime evidence and hosted evidence.
3. Include a workflow matrix, API results, test totals, reviewed commit, CI link, verified URLs and a list of inaccessible evidence. State what the supplied tests actually cover.
4. For each defect give reproducible steps, expected and actual results, affected role, impact, smallest recommended fix and retest. Prioritize submission blockers before optional improvements.
5. Finish with a short checklist the candidate can execute before submission. Never count an unverified requirement as passed or claim compliance with unavailable documents.
