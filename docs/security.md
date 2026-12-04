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
| API keys stay in `apps/api/.env`, which git ignores                                                                                                       | `.gitignore`                                                            |

"Private address" means the IP ranges in `security/is-private-address.ts`, for example `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` and `fe80::/10`.

## Local testing switch

`ALLOW_PRIVATE_ADDRESSES` in `apps/api/.env` turns all of the checks above off.

- Default: `false` (checks on).
- Set it to `true` only on your own computer, to test sites that run locally and to run the agent exam (its practice pages run on `127.0.0.1`).
- Never set it to `true` on a deployed server.

## Known gaps (not protected yet)

1. **Redirect requests still happen.** The browser follows a redirect without asking, so a public page that redirects to a private address still sends that request. The scenario stops before the agent reads the page, but the private page has already been asked for.
2. **Redirects later in the test are not re-checked.** The redirect check runs once, after the first page load. If the agent clicks a link that redirects to a private address, only the first request of that click is checked.
3. **A site name can change its address.** The check looks up a site's IP address, and the browser looks it up again a moment later. A site that answers with a public address the first time and a private address the second time can get through (this is called DNS rebinding).
4. **WebSocket connections are not checked.** The request blocking does not cover them.
5. **No login, no rate limit and no cap on waiting runs.** Anyone who can reach the API can start runs.

## Before deploying for other people

1. Run the browser on an isolated network that cannot reach private addresses at all. This is the only complete fix for gaps 1 to 4.
2. Add login, a per-user rate limit and a cap on waiting runs.
3. Consider an allowlist: only test websites the user owns or has permission to test.
4. Keep `ALLOW_PRIVATE_ADDRESSES=false`.
