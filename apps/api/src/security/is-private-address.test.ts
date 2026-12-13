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
    "192.0.0.1",
    "192.0.2.10",
    "198.18.0.1",
    "198.19.255.255",
    "198.51.100.7",
    "203.0.113.9",
    "224.0.0.1",
    "239.255.255.250",
    "240.0.0.1",
    "255.255.255.255",
    "64:ff9b:1::1",
    "100::1",
    "2001::1",
    "2001:db8::1",
    "3fff::1",
    "5f00::1",
    "ff02::1",
  ])("should treat %s as private", (ipAddress) => {
    expect(isPrivateAddress(ipAddress)).toBe(true);
  });

  it.each([
    ["64:ff9b::7f00:1", "127.0.0.1"],
    ["64:ff9b::127.0.0.1", "127.0.0.1"],
    ["64:ff9b::a00:5", "10.0.0.5"],
    ["2002:7f00:1::1", "127.0.0.1"],
    ["2002:c0a8:101::", "192.168.1.1"],
  ])("should treat %s as private because it leads to %s", (ipAddress) => {
    expect(isPrivateAddress(ipAddress)).toBe(true);
  });

  it.each([
    ["64:ff9b::808:808", "8.8.8.8"],
    ["64:ff9b::8.8.8.8", "8.8.8.8"],
    ["2002:808:808::1", "8.8.8.8"],
  ])("should treat %s as public because it leads to %s", (ipAddress) => {
    expect(isPrivateAddress(ipAddress)).toBe(false);
  });

  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "172.32.0.1",
    "192.0.3.1",
    "198.20.0.1",
    "223.255.255.255",
    "2606:4700::1111",
    "2001:4860:4860::8888",
  ])("should treat %s as public", (ipAddress) => {
    expect(isPrivateAddress(ipAddress)).toBe(false);
  });

  it("should treat text that is not an IP address as private", () => {
    expect(isPrivateAddress("not-an-ip")).toBe(true);
  });
});
