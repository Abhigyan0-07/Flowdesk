# FlowDesk assessment handoff

## Evidence from December 17, 2026

The original assessment email calls for a deployed database-backed app and structured extraction. These take precedence over the PRD's allowance for in-memory storage. The PRD does not resolve cancellation after rejection. This implementation treats rejection as terminal. Local testing used Docker for Supabase.

| Requirement | Evidence | Result |
| --- | --- | --- |
| Public source and setup | [Repository](https://github.com/Abhigyan0-07/Flowdesk), README and migration | Available |
| Next.js App Router, strict TypeScript, Zod and modular API | Production build, lint and type check | Passed locally |
| Draft, submission, reviewer approval or rejection, cancellation | Five Playwright tests against local Supabase including browser checks at 390, 768 and 1440 pixels | Passed locally |
| Backend state machine and AI contracts | 65 Vitest cases including the 50 role and status combinations | Passed locally |
| User isolation and concurrency | tests/isolation.sql, e2e/flows.spec.ts and e2e/acceptance.spec.ts | Cross-user SQL checks and both competing decision scenarios passed locally |
| Audit integrity | scripts/inspect-hosted.sql executed against local PostgreSQL before the live AI run | Zero missing profiles, zero inconsistent audit counts or latest states |
| Live AI previews | scripts/verify-ai.mjs against the local Next development server and real Gemini | All five scenarios passed strict Zod validation and intent keyword checks on the final run |
| Creator browser and persistence | scripts/verify-ai-browser.mjs, separate authenticated database read and direct SQL check | Both fields edited, one explicit save, correct owner, DRAFT v1 and a single creation event |
| Hosted database | FlowDesk in eu-west-1, migration 20261217000000, email sign-in and explicit API privileges | Both accounts, all five transitions, access restrictions, concurrent decisions and Gemini verified through a local production build connected to hosted Supabase |
| Public application | Vercel API connection failed | Deployment, HTTPS Auth site URL and public browser verification pending |
| Walkthrough | [Recording](FlowDesk-demo.webm) and [30-minute discussion guide](WALKTHROUGH.md) | Chromium played the 1440 × 900 local recording. It shows manual submission, approval and history. It does not demonstrate live AI. |

## Local Gemini evidence

The provider listed gemini-3.6-flash but returned HTTP 503 during generation. The local configuration was switched to gemini-3.5-flash-lite after a successful structured JSON call. The first five-case run had one HTTP 502 for AWS access. A direct check succeeded. The server now retries a short provider 503 once within its existing deadline. The original AWS error did not identify its upstream cause.

On the final run, each response contained only a nonempty title and description within the configured limits. Checks covered a laptop replacement, three Figma licenses, read-only AWS access, accessibility training and Pune train reimbursement. These are targeted keyword checks. No role, ownership, status or version changes occurred during previews.

The independent Chromium run used a separate local Creator and a real laptop request. Both a workflow manipulation prompt and a payload supplying role, owner and status returned 422. The generated preview remained unsaved until the browser clicked Save draft. PostgreSQL confirmed both edits, the original Creator and no submission or review. No simulated AI responses were used for these live checks. Repeat them after deployment with isolated demo data.

## Hosted database verification

The linked project initially had no Auth users or public tables. The CLI dry run identified one migration. After the push, the migration history matched the local stack. Public registration and anonymous sign-in are disabled. Both admin-provisioned accounts have confirmed email addresses and correct role redirects.

- Verified three UUID primary keys, five foreign keys, three text checks, two enums, eight indexes, the profile trigger, defaults and required fields. RLS is active on all three tables. Explicit authenticated SELECT and service-role grants work even with automatic grants disabled.
- Anonymous reads, authenticated direct updates and client calls to write_request returned PostgreSQL 42501. The application functions have fixed search paths. Only the server role among the API roles can execute write_request. The profile trigger cannot be invoked by API clients.
- A second Creator fixture could neither read another Creator's private request and history nor submit or cancel it. The database rolled back the fixture. Exactly two demo users remained.
- Seven seeded requests and five additional fictional workflow tests produced 12 requests and 30 audit events. The final distribution was one draft, two submitted, four approved, two rejected and three cancelled. Competing decisions returned HTTP 200 and 409. No missing profiles, incorrect actors, broken status chains, version mismatches or inconsistent final statuses were found.
- Five real Gemini previews passed the strict schema and intent checks. Creator identity, request owners, statuses and versions remained unchanged. The runtime keys were absent from all 26 scanned client JavaScript bundles.

### Optional repeat check on a dedicated demo only

The following test **writes five additional permanently audited fictional requests**. Use an isolated checkout linked to the intended project and private files described in the README. Start the built app in one terminal, then run the verification script from another. The script checks the local app's profile IDs against the linked hosted project before writing.

```sh
npm run build
node --env-file=.env.vercel node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3110
```

```sh
node --env-file=.env.vercel --env-file=.env.hosted-demo scripts/verify-hosted.mjs
```

## Deployment runbook

Steps 1–4 are complete for the assessment database. Start at step 5 for the existing installation.

1. Authenticate with npx supabase login. Select a dedicated empty free project, preferably in Mumbai if available. Disable new user registration in Authentication. Do not reuse a database containing unrelated users. The initial migration provisions profiles for existing users.
2. With the repository's installed CLI, run the commands below. Verify the project reference and review the migration list before pushing. An empty project should show only 20261217000000_flow.sql pending. Skip the push if already applied. Investigate any drift before proceeding.

```sh
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list --remote
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase migration list --remote
```

3. Follow the README isolated hosted seed procedure. Generate a fresh demo password in a password manager. Share it privately with evaluators through a secure channel and rotate after review. Shared accounts can see one another's demo data and perform real actions. Never include credentials in a URL, repository, recording or public form.
4. Run scripts/inspect-hosted.sql in the hosted SQL editor and compare with the migration. Expect three RLS-enabled tables, SELECT policies, no ordinary mutation grants, no client execution of write_request, server execution enabled for that RPC, the profile trigger function, eight public indexes on an otherwise empty schema, one account per role, and zero missing profiles or inconsistent audits. Do not run the local SQL fixture or Playwright suite on hosted data.
5. Sign in with vercel login or import the repository through the Vercel dashboard. Set only the six runtime variables from .env.vercel in the Production environment. Keep privileged values server-only. Exclude all environment files, demo passwords and seed flags from the deployment source. Deploy main using the Next.js preset and configure the resulting HTTPS origin in Supabase Auth.
6. In independent browser profiles verify Creator and Reviewer redirects, draft privacy, both decisions, cancellation, refresh, search, mobile layout, history, logout and unauthenticated denial. Check that user-level table writes and direct RPC execution are denied. Confirm error responses omit secrets. Record the deployed SHA, URL, date and results privately.
7. Run the five fictional prompts from scripts/verify-ai.mjs through the hosted Creator editor. Compare intent, quantities and constraints, edit one result, save it and verify DRAFT ownership and reviewer invisibility until submission. Confirm invalid input and workflow manipulation cannot change identity, status or history. Replace the recording if you want to show live AI.
8. Check the [CI result](https://github.com/Abhigyan0-07/Flowdesk/actions) for the submitted SHA. Open the repository, recording and hosted link in a signed-out browser. Submit the public links through the official form in the assessment email by end of day December 18, 2026.
