import { z } from "zod";

const emptyToNull = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const profileInput = z.object({
  displayName: z.string().trim().min(1).max(120),
  bio: z.preprocess(emptyToNull, z.string().max(500).nullable()),
  avatarUrl: z.preprocess(
    emptyToNull,
    z
      .string()
      .max(500)
      .regex(/^https:\/\/\S+$/, "Avatar address must use https")
      .nullable(),
  ),
  theme: z.enum(["synapse", "quiet"]),
});

export const organizationDetailsInput = z.object({
  organizationId: z.uuid(),
  displayName: z.string().trim().min(1).max(120),
  description: z.preprocess(emptyToNull, z.string().max(500).nullable()),
});

export const ownProfileSchema = z.object({
  display_name: z.string(),
  bio: z.string().nullable(),
  avatar_url: z.string().nullable(),
  theme: z.enum(["synapse", "quiet"]),
  institutional_identifier: z.string().nullable(),
});

export const organizationDetailsSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  display_name: z.string(),
  description: z.string().nullable(),
});
