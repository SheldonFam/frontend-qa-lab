import { BlockList, isIP } from "node:net";

// Ranges from the IANA special-purpose address registries that are not globally reachable, plus multicast
const PRIVATE_IPV4_RANGES = [
  { network: "0.0.0.0", prefix: 8 },
  { network: "10.0.0.0", prefix: 8 },
  { network: "100.64.0.0", prefix: 10 },
  { network: "127.0.0.0", prefix: 8 },
  { network: "169.254.0.0", prefix: 16 },
  { network: "172.16.0.0", prefix: 12 },
  { network: "192.0.0.0", prefix: 24 },
  { network: "192.0.2.0", prefix: 24 },
  { network: "192.168.0.0", prefix: 16 },
  { network: "198.18.0.0", prefix: 15 },
  { network: "198.51.100.0", prefix: 24 },
  { network: "203.0.113.0", prefix: 24 },
  { network: "224.0.0.0", prefix: 4 },
  { network: "240.0.0.0", prefix: 4 },
];

const PRIVATE_IPV6_RANGES = [
  { network: "::", prefix: 128 },
  { network: "::1", prefix: 128 },
  { network: "64:ff9b:1::", prefix: 48 },
  { network: "100::", prefix: 64 },
  { network: "2001::", prefix: 23 },
  { network: "2001:db8::", prefix: 32 },
  { network: "3fff::", prefix: 20 },
  { network: "5f00::", prefix: 16 },
  { network: "fc00::", prefix: 7 },
  { network: "fe80::", prefix: 10 },
  { network: "ff00::", prefix: 8 },
];

// These addresses carry an IPv4 address inside them, and that IPv4 address decides where they really lead
const IPV4_CARRYING_RANGES = [
  { network: "64:ff9b::", prefix: 96, firstIpv4Group: 6 },
  { network: "2002::", prefix: 16, firstIpv4Group: 1 },
];

const privateAddresses = new BlockList();

for (const range of PRIVATE_IPV4_RANGES) {
  privateAddresses.addSubnet(range.network, range.prefix, "ipv4");
}

for (const range of PRIVATE_IPV6_RANGES) {
  privateAddresses.addSubnet(range.network, range.prefix, "ipv6");
}

function getIpv6Groups(ipAddress: string): number[] {
  // The URL parser writes an IPv4 ending such as 64:ff9b::127.0.0.1 in hex groups, so every group can be read the same way
  const normalizedAddress = new URL(`http://[${ipAddress}]`).hostname.slice(
    1,
    -1,
  );
  const [headText, tailText] = normalizedAddress.split("::");
  const headGroups = headText ? headText.split(":") : [];
  const tailGroups = tailText ? tailText.split(":") : [];
  const missingGroupCount =
    tailText === undefined ? 0 : 8 - headGroups.length - tailGroups.length;
  const zeroGroups: string[] = Array.from(
    { length: missingGroupCount },
    () => "0",
  );

  return [...headGroups, ...zeroGroups, ...tailGroups].map((group) =>
    Number.parseInt(group, 16),
  );
}

function getCarriedIpv4Address(ipAddress: string): string | null {
  for (const range of IPV4_CARRYING_RANGES) {
    const rangeList = new BlockList();

    rangeList.addSubnet(range.network, range.prefix, "ipv6");

    if (rangeList.check(ipAddress, "ipv6")) {
      const groups = getIpv6Groups(ipAddress);
      const highGroup = groups[range.firstIpv4Group] ?? 0;
      const lowGroup = groups[range.firstIpv4Group + 1] ?? 0;

      return [
        highGroup >> 8,
        highGroup & 255,
        lowGroup >> 8,
        lowGroup & 255,
      ].join(".");
    }
  }

  return null;
}

export function isPrivateAddress(ipAddress: string): boolean {
  const ipVersion = isIP(ipAddress);

  if (ipVersion === 4) {
    return privateAddresses.check(ipAddress, "ipv4");
  }

  if (ipVersion === 6) {
    const carriedIpv4Address = getCarriedIpv4Address(ipAddress);

    if (carriedIpv4Address !== null) {
      return isPrivateAddress(carriedIpv4Address);
    }

    return privateAddresses.check(ipAddress, "ipv6");
  }

  return true;
}
