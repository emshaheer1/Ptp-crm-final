import { Role } from "@prisma/client";

export type CrmUserSeed = {
  username: string;
  firstName: string;
  role: Role;
};

/** Default CRM users seeded for local development. */
export const CRM_USERS: CrmUserSeed[] = [
  { username: "usama", firstName: "Usama Makda", role: Role.ADMIN },
  { username: "anjali", firstName: "Anjali", role: Role.ADMIN },
  { username: "rafiq", firstName: "Rafiq Makhani", role: Role.MANAGER },
  { username: "neelam", firstName: "Neelam Shabir", role: Role.EMPLOYEE },
  { username: "samiya", firstName: "Samiya Khan", role: Role.EMPLOYEE },
  { username: "dawood", firstName: "Dawood", role: Role.EMPLOYEE },
  { username: "mubashir", firstName: "Mubashir", role: Role.EMPLOYEE },
];
