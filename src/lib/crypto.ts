export async function hashOrgPasscode(
  orgCode: string,
  passcode: string
): Promise<string> {
  const normalized = `bidsight:${orgCode.trim().toUpperCase()}:${passcode.trim()}`;
  const data = new TextEncoder().encode(normalized);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateOrgCode(orgName: string): string {
  const prefix =
    orgName
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 4) || "ORG";
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `ORG-${prefix}-${digits}`;
}
