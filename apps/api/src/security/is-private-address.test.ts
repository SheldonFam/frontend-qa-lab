import { describe, expect, it } from "vitest";

import { isPrivateAddress } from "./is-private-address.js";

describe("isPrivateAddress", () => {
  it.each([
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "127.10.20.30",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "::",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:192.168.1.1",
  ])("should treat %s as private", (ipAddress) => {
    expect(isPrivateAddress(ipAddress)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700::1111"])(
    "should treat %s as public",
    (ipAddress) => {
      expect(isPrivateAddress(ipAddress)).toBe(false);
    },
  );

  it("should treat text that is not an IP address as private", () => {
    expect(isPrivateAddress("not-an-ip")).toBe(true);
  });
});
