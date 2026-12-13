import type { BrowserContext } from "playwright";

import { isPublicUrl, isWebUrl, toWebUrl } from "./is-public-url.js";

export async function blockPrivateRequests(
  context: BrowserContext,
): Promise<void> {
  await context.route("**/*", async (route) => {
    const requestUrl = route.request().url();

    if (!isWebUrl(new URL(requestUrl)) || (await isPublicUrl(requestUrl))) {
      await route.continue();
      return;
    }

    await route.abort("blockedbyclient");
  });

  // route() never sees WebSockets, so they are checked here with the same address rules
  await context.routeWebSocket("**/*", async (webSocketRoute) => {
    if (await isPublicUrl(toWebUrl(webSocketRoute.url()))) {
      webSocketRoute.connectToServer();
      return;
    }

    await webSocketRoute.close({
      code: 1008,
      reason: "Connections to private addresses are blocked",
    });
  });
}
