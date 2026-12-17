# FlowDesk technical walkthrough

[Open production](https://flowdesk-lyart.vercel.app) · [Play the captioned demo](https://raw.githubusercontent.com/Abhigyan0-07/Flowdesk/main/FlowDesk-production.mp4) · [Verification results](DELIVERY.md)

The recording follows a request for two seats at an inclusive design workshop in Pune. Watch how the generated preview remains editable, when the first audit event appears and how the decision becomes visible to both roles.

For a live walkthrough, open separate browser profiles for creator@flowdesk.example and reviewer@flowdesk.example. Use the password shared privately. Choose a distinct fictional title so the Reviewer can find the new request. Refresh after switching roles. Keep developer tools closed while signing in and avoid showing environment files or session cookies.

| Minutes | Demonstration and discussion |
| --- | --- |
| 0–3 | Introduce Alex as Creator and Jordan as Reviewer. Explain private drafts, the shared queue and the terminal rejection assumption. |
| 3–8 | Create a training request with Draft with AI, inspect the two generated fields and edit a detail. Save and prove the reviewer cannot see it yet. Submit and refresh the queue. If provider capacity is limited, show the recorded preview and continue with manual entry. |
| 8–12 | Approve with a comment. Inspect the creator timeline. Submit another request and cancel while the reviewer has it open. Explain why a stale action fails and why the row disappears. |
| 12–16 | Trace the HTTP handler into session.ts and requests.ts. Identify the trusted user ID, role lookup, strict schemas and differences between 403, 404 and 409. |
| 16–20 | Open workflow.ts and the matrix test. Discuss how to implement a change to the cancellation rule and keep the database guard aligned. |
| 20–24 | Review RLS policies, the service-only RPC, row lock, version check and append-only audit. Explain why a client cannot write a status directly. |
| 24–27 | Show extract.ts and its tests. Explain provider configuration, timeout, invalid JSON, prompt privacy and mandatory human review before saving. |
| 27–30 | Run Vitest, inspect the race test and discuss CI, hosted secrets, rate limits, pagination and monitoring. Reserve time for questions. |
