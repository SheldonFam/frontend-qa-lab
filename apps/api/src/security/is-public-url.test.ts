import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { isPublicUrl, toWebUrl } from "./is-public-url.js";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(),
}));

const lookupAllAddresses = vi.mocked(
  lookup as (
    hostname: string,
    options: { all: true },
  ) => Promise<LookupAddress[]>,
);

function mockLookupAddresses(addresses: string[]): void {
  lookupAllAddresses.mockResolvedValue(
    addresses.map((address) => ({
      address,
      family: address.includes(":") ? 6 : 4,
    })),
  );
}

describe("isPublicUrl", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should accept a website whose addresses are all public", async () => {
    mockLookupAddresses(["93.184.216.34", "2606:2800:220:1::1"]);

    expect(await isPublicUrl("https://example.com/login")).toBe(true);
    expect(lookup).toHaveBeenCalledWith("example.com", { all: true });
  });

  it("should reject a website that points to a private address", async () => {
    mockLookupAddresses(["127.0.0.1"]);

    expect(await isPublicUrl("http://localhost:3000/runs")).toBe(false);
  });

  it("should reject a website when any of its addresses is private", async () => {
    mockLookupAddresses(["93.184.216.34", "10.0.0.5"]);

    expect(await isPublicUrl("https://mixed.example.com")).toBe(false);
  });

  it("should look up IPv6 addresses without the brackets", async () => {
    mockLookupAddresses(["::1"]);

    expect(await isPublicUrl("http://[::1]:8080/")).toBe(false);
    expect(lookup).toHaveBeenCalledWith("::1", { all: true });
  });

  it("should reject a website whose name cannot be found", async () => {
    vi.mocked(lookup).mockRejectedValue(new Error("getaddrinfo ENOTFOUND"));

    expect(await isPublicUrl("https://no-such-site.example")).toBe(false);
  });

  it("should reject addresses that are not web pages", async () => {
    expect(await isPublicUrl("ftp://example.com/file.txt")).toBe(false);
    expect(await isPublicUrl("not a url")).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe("toWebUrl", () => {
  it.each([
    ["ws://example.com/socket", "http://example.com/socket"],
    ["wss://example.com/socket?room=1", "https://example.com/socket?room=1"],
    ["ws://127.0.0.1:8080/live", "http://127.0.0.1:8080/live"],
    ["wss://[::1]:9000/", "https://[::1]:9000/"],
  ])("should turn %s into %s", (webSocketUrl, webUrl) => {
    expect(toWebUrl(webSocketUrl)).toBe(webUrl);
  });

  it.each(["https://example.com/page", "ftp://example.com/file", "not a url"])(
    "should leave %s unchanged",
    (text) => {
      expect(toWebUrl(text)).toBe(text);
    },
  );
});
