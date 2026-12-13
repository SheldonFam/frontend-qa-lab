import { lookup } from "node:dns/promises";

import { isPrivateAddress } from "./is-private-address.js";

const WEB_PROTOCOLS = ["http:", "https:"];

export function isWebUrl(url: URL): boolean {
  return WEB_PROTOCOLS.includes(url.protocol);
}

const WEB_SOCKET_TO_WEB_PROTOCOLS: Record<string, string> = {
  "ws:": "http:",
  "wss:": "https:",
};

export function toWebUrl(webSocketUrl: string): string {
  if (!URL.canParse(webSocketUrl)) {
    return webSocketUrl;
  }

  const url = new URL(webSocketUrl);
  const webProtocol = WEB_SOCKET_TO_WEB_PROTOCOLS[url.protocol];

  if (webProtocol === undefined) {
    return webSocketUrl;
  }

  url.protocol = webProtocol;

  return url.href;
}

function getHostnameWithoutBrackets(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, "");
}

export async function isPublicUrl(urlText: string): Promise<boolean> {
  let url: URL;

  try {
    url = new URL(urlText);
  } catch {
    return false;
  }

  if (!isWebUrl(url)) {
    return false;
  }

  try {
    const results = await lookup(getHostnameWithoutBrackets(url), {
      all: true,
    });

    return (
      results.length > 0 &&
      results.every((result) => !isPrivateAddress(result.address))
    );
  } catch {
    return false;
  }
}
