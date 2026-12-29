const KEEP_UPPER = new Set([
  "LLC",
  "INC",
  "LTD",
  "LLP",
  "PLLC",
  "PC",
  "PA",
  "LP",
  "DBA",
  "USA",
  "NFP",
  "SC",
]);

function titleCasePiece(piece: string) {
  const match = piece.match(/^([^A-Za-z0-9]*)([A-Za-z0-9]+)([^A-Za-z0-9]*)$/);
  if (!match) return piece;

  const [, lead, core, trail] = match;
  const upper = core.toUpperCase();
  if (KEEP_UPPER.has(upper)) return `${lead}${upper}${trail}`;
  if (/^\d+$/.test(core)) return `${lead}${core}${trail}`;

  return `${lead}${core.charAt(0).toUpperCase()}${core.slice(1).toLowerCase()}${trail}`;
}

function titleCaseToken(token: string) {
  return token
    .split("-")
    .map((part) => part.split("'").map(titleCasePiece).join("'"))
    .join("-");
}

/** First letter of each word capital, remaining letters small. */
export function toTitleCase(value: string | null | undefined) {
  const raw = String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
  if (!raw) return "";

  return raw
    .split(/(\s+|&)/)
    .map((token) => {
      if (!token.trim() || token === "&") return token;
      return titleCaseToken(token);
    })
    .join("");
}

export function formatTableName(value: string | null | undefined) {
  return toTitleCase(value);
}

export function formatTableEmail(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function formatTablePhone(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export function displayOrDash(value: string | null | undefined) {
  const text = String(value ?? "").trim();
  return text || "—";
}
