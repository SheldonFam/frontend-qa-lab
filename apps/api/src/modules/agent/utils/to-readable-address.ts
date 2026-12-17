// decodeURI keeps codes such as %2F, %3F and %23, so the address still points to the same place
export function toReadableAddress(address: string): string {
  try {
    return decodeURI(address);
  } catch {
    return address;
  }
}
