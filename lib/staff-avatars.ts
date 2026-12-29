const STAFF_AVATAR_FILES = {
  usama: "/avatars/usama.webp",
  rafiq: "/avatars/rafiq.webp",
  dawood: "/avatars/dawood.webp",
  mubashir: "/avatars/mubashir.webp",
  anjali: "/avatars/anjali.webp",
  samiya: "/avatars/samiya.webp",
  neelam: "/avatars/neelam.webp",
} as const;

type StaffKey = keyof typeof STAFF_AVATAR_FILES;

const STAFF_ALIASES: Record<string, StaffKey> = {
  usama: "usama",
  "usama makda": "usama",
  rafiq: "rafiq",
  "rafiq makhani": "rafiq",
  dawood: "dawood",
  mubashir: "mubashir",
  anjali: "anjali",
  samiya: "samiya",
  "samiya khan": "samiya",
  neelam: "neelam",
  "neelam shabir": "neelam",
};

function normalizeStaffKey(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

export function staffAvatarSrc(
  name?: string | null,
  username?: string | null,
) {
  const candidates = [
    username,
    name,
    name?.split(/\s+/)[0],
  ].map(normalizeStaffKey);

  for (const candidate of candidates) {
    const key = STAFF_ALIASES[candidate];
    if (key) return STAFF_AVATAR_FILES[key];
  }
  return null;
}
