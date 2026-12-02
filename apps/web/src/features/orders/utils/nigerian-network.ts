export type NigerianVtuNetwork = "mtn" | "airtel" | "glo" | "t2mobile";

const NETWORK_PREFIXES: Array<{
  network: NigerianVtuNetwork;
  prefixes: string[];
}> = [
  {
    network: "mtn",
    prefixes: [
      "07025",
      "07026",
      "0703",
      "0704",
      "0706",
      "0803",
      "0806",
      "0810",
      "0813",
      "0814",
      "0816",
      "0903",
      "0906",
      "0913",
      "0916",
    ],
  },
  {
    network: "airtel",
    prefixes: [
      "0701",
      "0708",
      "0802",
      "0808",
      "0812",
      "0901",
      "0902",
      "0904",
      "0907",
      "0911",
      "0912",
    ],
  },
  {
    network: "glo",
    prefixes: ["0705", "0805", "0807", "0811", "0815", "0905", "0915"],
  },
  {
    network: "t2mobile",
    prefixes: ["0809", "0817", "0818", "0908", "0909"],
  },
];

/**
 * Normalize a Nigerian phone number to local 0-prefixed digits (e.g. +2348031234567 -> 08031234567).
 */
export function normalizeNigerianPhoneDigits(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length >= 6) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

/**
 * Detect Nigerian mobile network provider from phone number prefix.
 * Returns null if fewer than 4 local digits are present or prefix is unknown.
 */
export function detectNigerianNetwork(
  phone: string
): NigerianVtuNetwork | null {
  const normalized = normalizeNigerianPhoneDigits(phone);
  if (normalized.length < 4) return null;

  for (const group of NETWORK_PREFIXES) {
    for (const prefix of group.prefixes) {
      if (normalized.startsWith(prefix)) {
        return group.network;
      }
    }
  }

  return null;
}
