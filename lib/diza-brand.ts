export type DizaBrand = "taco-bell" | "little-caesars";

/** Little Caesars locations are the Diza companies whose name includes "pizza". */
export function dizaBrandFromCompany(companyName: string | null | undefined): DizaBrand {
  return /pizza/i.test(companyName ?? "") ? "little-caesars" : "taco-bell";
}

export function companyMatchesDizaBrand(
  companyName: string | null | undefined,
  brand: DizaBrand,
) {
  return dizaBrandFromCompany(companyName) === brand;
}
