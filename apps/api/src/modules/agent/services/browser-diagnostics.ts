import type { Page } from "playwright";
import type { BrowserDiagnostics } from "../types/tool.types.js";

import { addSavedItem, shortenText } from "../../../utils/saved-items.js";

export function createBrowserDiagnostics(): BrowserDiagnostics {
  return {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
}

export function attachBrowserDiagnostics(
  page: Page,
  diagnostics: BrowserDiagnostics,
): void {
  page.on("console", (message) => {
    if (message.type() === "error") {
      addSavedItem(diagnostics.consoleErrors, shortenText(message.text()));
    }
  });

  page.on("pageerror", (error) => {
    addSavedItem(diagnostics.pageErrors, shortenText(error.message));
  });

  page.on("requestfailed", (request) => {
    const failure = request.failure();

    addSavedItem(
      diagnostics.failedRequests,
      `${request.method()} ${shortenText(request.url())} - ${failure?.errorText ?? "Unknown error"}`,
    );
  });

  // "requestfailed" only covers requests with no response, so 404 and 500 responses are collected here
  page.on("response", (response) => {
    if (response.status() < 400) {
      return;
    }

    // Some servers send only the number ("404"), so this avoids a trailing space
    const status = `${response.status()} ${response.statusText()}`.trim();

    addSavedItem(
      diagnostics.failedRequests,
      `${response.request().method()} ${shortenText(response.url())} - ${status}`,
    );
  });
}
