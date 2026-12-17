# FlowDesk

[![FlowDesk checks](https://github.com/Abhigyan0-07/Flowdesk/actions/workflows/checks.yml/badge.svg)](https://github.com/Abhigyan0-07/Flowdesk/actions/workflows/checks.yml)

[Open the live application](https://flowdesk-lyart.vercel.app) · [Watch the production walkthrough](https://raw.githubusercontent.com/Abhigyan0-07/Flowdesk/main/FlowDesk-production.mp4) · [Assessment evidence](DELIVERY.md)

FlowDesk routes workplace requests from a private draft to a reviewer decision. In the captioned recording, a Creator uses Gemini to draft a workshop request, edits it and submits it. A Reviewer approves it with a comment. The Creator then checks the decision history. See the [30-minute walkthrough](WALKTHROUGH.md) for a guided code review.

### Evaluator access

Open the live link in two separate browser profiles. Use creator@flowdesk.example in one and reviewer@flowdesk.example in the other, with the password provided privately. No Vercel account is required. Choose **New request → Draft with AI**, describe a fictional request, edit the preview and select **Save draft**. Open the saved draft and submit it. Refresh the Reviewer queue to approve or reject it. Refresh the Creator view to see the outcome. Use only fictional data. Both accounts are shared and completed decisions remain in history.

**Cancellation assumption** — Creators can cancel their own draft or submitted request. Approved, rejected and cancelled requests are terminal. The PRD leaves cancellation after rejection ambiguous. To change this interpretation, update the shared transition map, SQL guard and matrix tests together.

## Run locally

Use Node 22.20+ on the 22 line, npm and Docker with Linux containers. The Supabase CLI is pinned by the lockfile. Run these from the project root with Docker running.

```sh
npm ci
npx supabase start -x studio,imgproxy,inbucket,logflare,vector,realtime,storage-api,edge-runtime,supavisor
node scripts/local.mjs
npm run seed
npm run dev
```

Open [the local dashboard](http://localhost:3000). The local script reads Supabase status and creates a gitignored .env.local with a random demo password. It refuses to overwrite an existing file. Run the seed once on an empty demo project. It creates confirmed accounts through the admin API, promotes only the newly created reviewer and inserts seven fictional requests through the transactional function. It fails on an existing account to avoid granting privileges to someone else.

| Email | Access |
| --- | --- |
| creator@flowdesk.example | Own requests and history |
| reviewer@flowdesk.example | Submitted queue and own decisions |

Both accounts use DEMO_PASSWORD from .env.local. These are shared fictional identities. Anyone holding the password can act in either role and see shared demo data. Use a separate disposable project, keep credentials private, rotate after evaluation and never enter real workplace information. Disable open signups in hosted Auth. The local config disables signups on startup. Admin-created users default to Creator even if metadata specifies a role.

For later sessions restart the same Supabase stack and run npm run dev. Stop it with npx supabase stop. Keep local keys and database volumes private.

## Server configuration

| Variable | Purpose |
| --- | --- |
| SUPABASE_URL | Project API URL |
| SUPABASE_ANON_KEY | Supabase client key for session and RLS reads |
| SUPABASE_SERVICE_ROLE_KEY | Privileged server key for mutations, scoped name resolution and offline provisioning |
| AI_PROVIDER | openai by default, or gemini through its OpenAI-compatible endpoint |
| AI_MODEL | Defaults to gpt-5.4-mini for OpenAI or gemini-3.6-flash for Gemini. Remove any previous override when switching providers. |
| AI_API_KEY | Key for the selected provider |
| DEMO_PASSWORD | Local seed and tests only, minimum 14 characters |
| ISOLATED_DEMO | Set to yes only while seeding a disposable hosted project |

All settings stay server-side. Never prefix keys with NEXT_PUBLIC_. Restart after editing the environment. Without an AI key manual workflows remain available and extraction returns 503. To verify a real provider, enter a fictional request under New request → Draft with AI, generate, inspect and edit both fields, then save. Only the entered prompt goes to the model. Generated content has no authority to save or transition a request.

## Design

- Next.js App Router and React render a responsive Tailwind dashboard. Native dialogs, labelled controls, React Hook Form and Sonner handle interactions. Search and status filtering operate on the authenticated dataset. Refresh retrieves current data. Reviewer counts include the shared queue and personal decisions.
- src/proxy.ts verifies Supabase Auth and selects the role route. Server-only cookie handling uses HttpOnly and SameSite Lax with Secure on Vercel. API handlers independently call getUser and load the profile. Invalid sessions return 401. Writes require JSON and reject cross-site browser requests.
- src/app/api/[...path]/route.ts handles HTTP dispatch and structured errors. src/server/requests.ts parses strict Zod payloads and checks ownership, visibility and role. src/domain/workflow.ts supplies the five legal edges and visible actions. Request content is fixed after saving. Review comments are optional.
- The migration enables RLS on all three tables. Users have SELECT access under policies and cannot assign roles, mutate requests or edit history directly. Reviewer access ends when someone else decides or the creator cancels. Names are resolved server-side from visible rows. The API reads in batches of 500 and resolves names in groups of 100. For large organizations move filtering and aggregation into paginated SQL queries.
- Only the backend service role can invoke write_request. The service binds actor to the verified user. SQL reads the trusted role, locks the request, verifies version, ownership and transition, and writes history in the same transaction. A racing writer receives a conflict. The service key bypasses RLS and must remain secret.
- Titles and descriptions are trimmed with respective limits of 1–150 and 1–5000 characters. Comments allow 1000 characters. AI prompts allow 3–4000. The provider receives a strict two-field JSON schema. Zod rejects extra fields, blank text and oversized outputs before preview.

## HTTP contract

Use application/json and keep session cookies between calls.

| Method and path | Input | Success |
| --- | --- | --- |
| POST /api/login | email, password | 200 |
| POST /api/logout | empty object | 200 |
| GET /api/requests | none | 200 profile and items |
| GET /api/requests/{id} | UUID | 200 request with history |
| POST /api/requests | title, description | 201 id |
| POST /api/requests/{id} | target, version and optional comment | 200 id |
| POST /api/extract | prompt | 200 title and description |

Errors use {"error":{"code":"…","message":"…"}} with optional fields. Malformed input returns 400, expired sessions 401, forbidden actions 403, invisible or missing rows 404, stale or invalid transitions 409, schema failures 422 and provider failures 502 or 503. Refresh on conflict before choosing another action.

## Verification

```sh
npm run lint
npm run check
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Use the seeded local instance. Playwright starts a production server on port 3100, writes additional fictional requests and saves a silent WebM in test-results. The API test checks RLS, direct RPC denial, concurrency, audit and cancellation. Vitest covers all 50 combinations of role, source and destination plus validation and mocked AI contracts. GitHub Actions runs checks against fresh local containers. No hosted secrets are needed in CI.

## Publishing

1. The assessment database is already migrated and seeded. For a separate fresh Supabase project, disable public signups, check the target and use the versioned CLI migrations in [DELIVERY.md](DELIVERY.md).
2. Keep Docker settings in .env.local. For hosted use, .env.vercel contains the three Supabase and three AI runtime variables. The existing SUPABASE_ANON_KEY name accepts the publishable key and SUPABASE_SERVICE_ROLE_KEY accepts the server secret key. Store ISOLATED_DEMO=yes and a fresh DEMO_PASSWORD separately in .env.hosted-demo. Only for **initial provisioning of an empty demo**, run node --env-file=.env.vercel --env-file=.env.hosted-demo scripts/seed.mjs. Never rerun the seed on the existing assessment project.
3. Import [main](https://github.com/Abhigyan0-07/Flowdesk) into Vercel with the Next.js preset. Set the three hosted Supabase variables and the selected AI settings in production. Keep seed credentials out of Vercel. Set the Supabase site URL to the HTTPS deployment.
4. Before sharing access, configure provider spending limits and deployment rate limits for login and extraction. Verify both roles in separate sessions, cancellation visibility, real AI generation, logout and mobile layout. Share demo credentials privately.

## Assessment verification

The assessment email requires PostgreSQL even though the PRD allows in-memory storage. The local stack runs entirely on Docker and requires no hosted database account. For development without Docker, point the server at a dedicated migrated Supabase sandbox instead. The automated browser suite deliberately requires local Supabase.

For real extraction, create a restricted project key in the [OpenAI dashboard](https://platform.openai.com/api-keys) or [Google AI Studio](https://aistudio.google.com/). Set AI_API_KEY in .env.local and choose AI_PROVIDER=openai or AI_PROVIDER=gemini. Keep the existing Supabase settings. The verified Gemini configuration used AI_MODEL=gemini-3.5-flash-lite. Restart the local server. These optional checks use real API quota. The first requests five previews. The second uses Chromium and saves one edited draft in local Supabase.

```sh
node --env-file=.env.local scripts/verify-ai.mjs
node --env-file=.env.local scripts/verify-ai-browser.mjs
```

The scripts default to port 3000 and the demo Creator. For a separate local test profile, put VERIFY_PORT, VERIFY_EMAIL and VERIFY_PASSWORD in an ignored .env.verify file and add --env-file=.env.verify before the script path. Run without concurrent edits. The preview check verifies intent keywords and compares the profile ID, request IDs, owners, versions and states before and after. Review factual accuracy in the editor. The browser check validates both edits and the creation history through an independent authenticated database client.

The server rejects empty model results and obvious workflow manipulation. Strict schema validation and separation from mutations protect identity and state even if the model misunderstands a prompt. A provider HTTP 503 can trigger one retry inside the original 25-second deadline. Quota errors are not retried. Provider access, capacity and quota failures return 503, unreachable or invalid responses return 502 and timeout returns 504.

Run tests/isolation.sql on the disposable local database only. CI creates temporary identities in a rolled-back transaction to check metadata defaults, private drafts, reviewer isolation, restricted grants and audit visibility. For hosted projects use the read-only queries in scripts/inspect-hosted.sql and the steps in [the delivery checklist](DELIVERY.md).
