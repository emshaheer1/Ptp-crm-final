import { ClientCategory, ClientStatus } from "@prisma/client";
import { z } from "zod";
import { CLIENT_EXTRA_FIELD_IDS } from "@/lib/client-extra-fields";
import { CLIENT_SERVICE_HREFS } from "@/lib/client-services";
import { isUsStateCode, isUsZipCode } from "@/lib/us-address";

const extraFieldEnum = z.enum(CLIENT_EXTRA_FIELD_IDS);
const serviceHrefEnum = z.enum(CLIENT_SERVICE_HREFS);

export const clientProfileWriteSchema = z
  .object({
    name: z.string().trim().min(1, "Name of client is required"),
    companyName: z.string().trim().optional().default(""),
    email: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        message: "Enter a valid email",
      }),
    phone: z.string().trim().optional().default(""),
    status: z.nativeEnum(ClientStatus).optional(),
    category: z.enum(["INDIVIDUAL", "BUSINESS", "DIZA"]),
    enabledServices: z
      .array(serviceHrefEnum)
      .min(1, "Select at least one service"),
    extraFields: z.array(extraFieldEnum).optional().default([]),
    addressStreet: z.string().trim().optional().default(""),
    addressUnit: z.string().trim().optional().default(""),
    addressCity: z.string().trim().optional().default(""),
    addressState: z.string().trim().optional().default(""),
    addressZip: z.string().trim().optional().default(""),
    feinNumber: z.string().trim().optional().default(""),
    fileNumber: z.string().trim().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.category === "BUSINESS" && !data.companyName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["companyName"],
        message: "Company/business name is required",
      });
    }

    const extras = new Set(data.extraFields);
    if (extras.has("address")) {
      if (!data.addressCity) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["addressCity"],
          message: "City is required",
        });
      }
      if (!isUsStateCode(data.addressState)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["addressState"],
          message: "Select a state",
        });
      }
      if (!isUsZipCode(data.addressZip)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["addressZip"],
          message: "Enter a 5-digit ZIP or ZIP+4",
        });
      }
    }
    if (extras.has("fein") && !data.feinNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["feinNumber"],
        message: "SSN / EIN is required",
      });
    }
    if (extras.has("fileNumber") && !data.fileNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fileNumber"],
        message: "File number is required",
      });
    }
  });

export function clientWriteData(data: z.infer<typeof clientProfileWriteSchema>) {
  const extras = [...new Set(data.extraFields)];
  const includeAddress = extras.includes("address");
  const includeFein = extras.includes("fein");
  const includeFileNumber = extras.includes("fileNumber");

  return {
    name: data.name,
    companyName: data.companyName ?? "",
    email: data.email || null,
    phone: data.phone || null,
    status: data.status ?? ClientStatus.ACTIVE,
    category: data.category as ClientCategory,
    enabledServices: [...new Set(data.enabledServices)],
    extraFields: extras,
    addressStreet: includeAddress ? data.addressStreet : "",
    addressUnit: includeAddress ? data.addressUnit : "",
    addressCity: includeAddress ? data.addressCity : "",
    addressState: includeAddress ? data.addressState : "",
    addressZip: includeAddress ? data.addressZip : "",
    feinNumber: includeFein ? data.feinNumber : "",
    fileNumber: includeFileNumber ? data.fileNumber : "",
  };
}
