import { describe, expect, it } from "vitest";

import { getFriendlyError } from "./get-friendly-error";

describe("getFriendlyError", () => {
  it("should explain a site that refused the connection and keep the original text", () => {
    const error =
      "page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4599/";

    expect(getFriendlyError(error)).toEqual({
      message:
        "Couldn't reach the site: it refused the connection. Is it running?",
      technicalDetails: error,
    });
  });

  it("should explain an address that does not exist", () => {
    expect(
      getFriendlyError(
        "page.goto: net::ERR_NAME_NOT_RESOLVED at https://no-such-site.example/",
      ).message,
    ).toBe("Couldn't find this website address. Check the URL.");
  });

  it("should explain a page that took too long", () => {
    expect(
      getFriendlyError("page.goto: Timeout 30000ms exceeded.").message,
    ).toBe("The page took too long to respond.");
    expect(
      getFriendlyError(
        "page.goto: net::ERR_CONNECTION_TIMED_OUT at https://a.example/",
      ).message,
    ).toBe("The page took too long to respond.");
  });

  it("should explain a certificate problem", () => {
    expect(
      getFriendlyError(
        "page.goto: net::ERR_CERT_AUTHORITY_INVALID at https://a.example/",
      ).message,
    ).toBe("The site's security certificate isn't valid.");
  });

  it("should show other errors as they are, with no technical details", () => {
    const error = "Agent reached the maximum step limit (20)";

    expect(getFriendlyError(error)).toEqual({
      message: error,
      technicalDetails: null,
    });
  });
});
