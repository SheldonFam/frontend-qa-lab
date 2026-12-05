const WRONG_DETAILS_STATUS = 401;
const TOO_MANY_TRIES_STATUS = 429;

export function getSignInErrorMessage(status: number): string {
  if (status === WRONG_DETAILS_STATUS) {
    return "The email or password is wrong.";
  }

  if (status === TOO_MANY_TRIES_STATUS) {
    return "Too many tries. Wait a few seconds and try again.";
  }

  return "Could not sign in. Try again.";
}
