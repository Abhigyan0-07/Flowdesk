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
| Audit integrity | scripts/inspect-hosted.sql executed against local PostgreSQL | One demo account per role, zero missing profiles, zero inconsistent audit counts or latest states |
| AI preview | Mocked success, retry, editing and explicit save. Provider failures simulated in Vitest | Live check stopped at laptop with 503 CONFIG. No real provider result for any of the five scenarios |
| Hosted database and URL | Supabase CLI lacked authentication. Vercel account endpoint refused the connection | Blocked. No hosted project, accounts, security checks or deployment verified |
| Walkthrough | [Recording](FlowDesk-demo.webm) and [30-minute discussion guide](WALKTHROUGH.md) | Chromium played the 1440 × 900 local recording. It shows manual submission, approval and history. It does not demonstrate live AI. |

## Finish hosted deployment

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
5. Sign in with vercel login or import the repository through the Vercel dashboard. Set production environment variables from the hosted project and AI provider per README. Never upload .env.local or .env.demo. Deploy main using the Next.js preset and configure the resulting HTTPS origin in Supabase Auth.
6. In independent browser profiles verify Creator and Reviewer redirects, draft privacy, both decisions, cancellation, refresh, search, mobile layout, history, logout and unauthenticated denial. Check that user-level table writes and direct RPC execution are denied. Confirm error responses omit secrets. Record the deployed SHA, URL, date and results privately.
7. Run the five fictional prompts from scripts/verify-ai.mjs through the hosted Creator editor. Compare intent, quantities and constraints, edit one result, save it and verify DRAFT ownership and reviewer invisibility until submission. Confirm invalid input and workflow manipulation cannot change identity, status or history. Replace the recording if you want to show live AI.
8. Check the [CI result](https://github.com/Abhigyan0-07/Flowdesk/actions) for the submitted SHA. Open the repository, recording and hosted link in a signed-out browser. Submit the public links through the official form in the assessment email by end of day December 18, 2026.
