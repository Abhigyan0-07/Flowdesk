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
| Hosted database and URL | Supabase CLI lacked authentication. Vercel account endpoint refused the connection | Blocked. No hosted project, accounts, security checks or deployment verified |
| Walkthrough | [Recording](FlowDesk-demo.webm) and [30-minute discussion guide](WALKTHROUGH.md) | Chromium played the 1440 × 900 local recording. It shows manual submission, approval and history. It does not demonstrate live AI. |

## Local Gemini evidence

The provider listed gemini-3.6-flash but returned HTTP 503 during generation. The local configuration was switched to gemini-3.5-flash-lite after a successful structured JSON call. The first five-case run had one HTTP 502 for AWS access. A direct check succeeded. The server now retries a short provider 503 once within its existing deadline. The original AWS error did not identify its upstream cause.

On the final run, each response contained only a nonempty title and description within the configured limits. Checks covered a laptop replacement, three Figma licenses, read-only AWS access, accessibility training and Pune train reimbursement. These are targeted keyword checks. No role, ownership, status or version changes occurred during previews.

The independent Chromium run used a separate local Creator and a real laptop request. Both a workflow manipulation prompt and a payload supplying role, owner and status returned 422. The generated preview remained unsaved until the browser clicked Save draft. PostgreSQL confirmed both edits, the original Creator and no submission or review. No simulated AI responses were used for these live checks. Repeat them after deployment with isolated demo data.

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
