import type { BrowserContext } from "playwright";

import { isPublicUrl, isWebUrl } from "./is-public-url.js";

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
}
