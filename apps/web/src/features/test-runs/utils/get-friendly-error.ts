export interface FriendlyError {
  message: string;
  technicalDetails: string | null;
}

const KNOWN_ERRORS: { pattern: RegExp; message: string }[] = [
  {
    pattern: /net::ERR_CONNECTION_REFUSED/,
    message:
      "Couldn't reach the site: it refused the connection. Is it running?",
  },
  {
    pattern: /net::ERR_NAME_NOT_RESOLVED/,
    message: "Couldn't find this website address. Check the URL.",
  },
  {
    pattern: /net::ERR_CONNECTION_TIMED_OUT|Timeout \d+ms exceeded/,
    message: "The page took too long to respond.",
  },
  {
    pattern: /net::ERR_CERT_/,
    message: "The site's security certificate isn't valid.",
  },
];

export function getFriendlyError(error: string): FriendlyError {
  const knownError = KNOWN_ERRORS.find(({ pattern }) => pattern.test(error));

  if (!knownError) {
    return { message: error, technicalDetails: null };
  }

  return { message: knownError.message, technicalDetails: error };
}
