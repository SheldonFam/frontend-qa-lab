# Security notes

Frontend QA Lab opens any website a user types, in a real browser that runs on the same machine as the API. Without protection, that browser could be pointed at private places such as `localhost`, a home router, or a cloud server's metadata address. This kind of attack is called Server-Side Request Forgery (SSRF).

This page lists what is protected today, what is not protected yet, and what must be added before the app is deployed for other people.

## What is protected today

| Protection                                                                                                                                                | Where in the code                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| A run is refused when its target URL is not a public website (private, local or unknown addresses)                                                        | `run.controller.ts`, using `security/is-public-url.ts`                  |
| Every request the browser makes (pages, images, scripts, page calls) to a private address is blocked                                                      | `security/block-private-requests.ts`, switched on in `agent-runtime.ts` |
| If the first page load ends on a private address (for example after a redirect), the scenario stops before the agent reads the page or takes a screenshot | `agent-scenario-runner.ts`                                              |
| Service workers are turned off, so the request blocking above cannot be skipped through them                                                              | `browser/browser-manager.ts`                                            |
| The agent has no tool that runs JavaScript, and is limited to 20 steps                                                                                    | `agent-scenario-runner.ts`                                              |
| Website text is treated as data, not instructions, and AI plans with injection-like text are blocked                                                      | Agent system prompt, `planner.service.ts`                               |
| Each AI request stops after 60 seconds. The AI library retries a request that ran out of time twice, so one AI step can take up to about 3 minutes        | `utils/create-openai-client.ts`                                         |
| A whole run stops after 60 minutes and is marked as failed. The limit is checked between steps, so the step that is running finishes first                | `runs/services/run.service.ts`                                          |
| Sign-in with email and password exists, and sign-up is turned off, so only accounts made with the `create-admin` command can sign in                      | `auth/auth.ts`                                                          |
| Passwords are stored as hashes, never as plain text                                                                                                       | Better Auth                                                             |
| Sign-in is limited to 3 tries every 10 seconds per IP address                                                                                             | `auth/auth.ts`                                                          |
| Sign-in requests are accepted only from the web app's address (`FRONTEND_URL`)                                                                            | `auth/auth.ts`                                                          |
| Runs need sign-in: listing, starting, viewing, following live and cancelling runs, and screenshots. The health check and sign-in routes stay open | `middleware/require-sign-in.ts`                                         |
| API keys stay in `apps/api/.env`, which git ignores                                                                                                       | `.gitignore`                                                            |

"Private address" means the IP ranges in `security/is-private-address.ts`, for example `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` and `fe80::/10`.

## Local testing switch

`ALLOW_PRIVATE_ADDRESSES` in `apps/api/.env` turns off the private address checks above. It does not change sign-in.

- Default: `false` (checks on).
- Set it to `true` only on your own computer, to test sites that run locally and to run the agent exam (its practice pages run on `127.0.0.1`).
- Never set it to `true` on a deployed server.

## Sign-in accounts

Sign-up is turned off. To create your own account, add `BETTER_AUTH_SECRET` to `apps/api/.env` first (make one with `openssl rand -base64 32`), then run:

```bash
cd apps/api
npx auth@1.7.29 create-admin --config src/auth/auth.ts --email you@example.com --name "Your Name"
```

The command asks for the password, so it is never saved in a file or in your terminal history. Use the same version as `better-auth` in `apps/api/package.json`.

## Known gaps (not protected yet)

1. **Redirect requests still happen.** The browser follows a redirect without asking, so a public page that redirects to a private address still sends that request. The scenario stops before the agent reads the page, but the private page has already been asked for.
2. **Redirects later in the test are not re-checked.** The redirect check runs once, after the first page load. If the agent clicks a link that redirects to a private address, only the first request of that click is checked.
3. **A site name can change its address.** The check looks up a site's IP address, and the browser looks it up again a moment later. A site that answers with a public address the first time and a private address the second time can get through (this is called DNS rebinding).
4. **WebSocket connections are not checked.** The request blocking does not cover them.
5. **No cap on waiting runs.** A signed-in user can add as many runs to the queue as they like.
6. **The sign-in limit trusts the `X-Forwarded-For` header.** Better Auth reads the user's IP address from this header. Without a proxy in front of the API that sets it, a person can send a different value on each try and get around the limit. When the header is missing, everyone shares one sign-in counter and the API prints a "Rate limiting could not determine a client IP" warning. On your own computer this is harmless.

## Before deploying for other people

1. Run the browser on an isolated network that cannot reach private addresses at all. This is the only complete fix for gaps 1 to 4.
2. Add a cap on waiting runs.
3. Run the API with `NODE_ENV=production`, put it behind a proxy that sets `X-Forwarded-For`, and tell Better Auth which proxy to trust (`advanced.ipAddress` in `auth/auth.ts`).
4. Consider an allowlist: only test websites the user owns or has permission to test.
5. Keep `ALLOW_PRIVATE_ADDRESSES=false`.
6. Serve the web app and the API from the same site. The sign-in cookie uses `SameSite=Lax`, so the browser does not send it to an API on a different site. If they must be on different sites, follow the Cookies guide in the Better Auth docs.
7. Live updates (`GET /runs/:id/events`) keep a connection open while a run is going. Serve the API over HTTP/2, because over HTTP/1.1 a browser allows only 6 of these connections per site. If a proxy closes quiet connections, make the API send a comment line (starting with `:`) every 15 seconds or so.
