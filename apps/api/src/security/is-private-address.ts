import { BlockList, isIP } from "node:net";

const PRIVATE_IPV4_RANGES = [
  { network: "0.0.0.0", prefix: 8 },
  { network: "10.0.0.0", prefix: 8 },
  { network: "100.64.0.0", prefix: 10 },
  { network: "127.0.0.0", prefix: 8 },
  { network: "169.254.0.0", prefix: 16 },
  { network: "172.16.0.0", prefix: 12 },
  { network: "192.168.0.0", prefix: 16 },
];

const PRIVATE_IPV6_RANGES = [
  { network: "::", prefix: 128 },
  { network: "::1", prefix: 128 },
  { network: "fc00::", prefix: 7 },
  { network: "fe80::", prefix: 10 },
];

const privateAddresses = new BlockList();

for (const range of PRIVATE_IPV4_RANGES) {
  privateAddresses.addSubnet(range.network, range.prefix, "ipv4");
}

for (const range of PRIVATE_IPV6_RANGES) {
  privateAddresses.addSubnet(range.network, range.prefix, "ipv6");
}

export function isPrivateAddress(ipAddress: string): boolean {
  const ipVersion = isIP(ipAddress);

  if (ipVersion === 4) {
    return privateAddresses.check(ipAddress, "ipv4");
  }

  if (ipVersion === 6) {
    return privateAddresses.check(ipAddress, "ipv6");
  }

  return true;
}
