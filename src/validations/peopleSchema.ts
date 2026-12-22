import { z } from "zod";
import type { People, PeopleRequest } from "@/types/people";

const id = z
  .string()
  .regex(/^[1-9]\d*$/, "Pilih data dari master.")
  .refine((value) => Number.isSafeInteger(Number(value)), "ID tidak valid.");
export const createManualPeopleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi.")
    .max(150, "Maksimal 150 karakter."),
  nip: z.string().trim().max(100, "Maksimal 100 karakter."),
  position: z.string().trim().max(255, "Maksimal 255 karakter."),
  jobTitleId: id,
  outletId: id,
  status: z.enum(["active", "inactive"]),
});
export type PeopleFormValues = z.infer<typeof createManualPeopleSchema>;
export const emptyPeople: PeopleFormValues = {
  name: "",
  nip: "",
  position: "",
  jobTitleId: "",
  outletId: "",
  status: "active",
};
export const peopleValues = (person: People): PeopleFormValues => ({
  name: person.name,
  nip: person.nip ?? "",
  position: person.position ?? "",
  jobTitleId: String(person.job_title_id),
  outletId: String(person.outlet_id),
  status: person.is_active ? "active" : "inactive",
});
export const buildPeople = (values: PeopleFormValues): PeopleRequest => ({
  name: values.name.trim(),
  nip: values.nip.trim() || null,
  position: values.position.trim() || null,
  job_title_id: Number(values.jobTitleId),
  outlet_id: Number(values.outletId),
  is_active: values.status === "active",
});
export const updatePeopleSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi.").max(150),
    nip: z.string().trim().max(100).nullable(),
    position: z.string().trim().max(255).nullable(),
    job_title_id: z.number().int().positive().refine(Number.isSafeInteger),
    outlet_id: z.number().int().positive().refine(Number.isSafeInteger),
    is_active: z.boolean(),
  })
  .partial();
export function peopleChanges(values: PeopleFormValues, baseline: People) {
  const current = buildPeople(values);
  return Object.fromEntries(
    Object.entries(current).filter(
      ([key, value]) =>
        (baseline.source !== "ad" ||
          key === "job_title_id" ||
          key === "is_active") &&
        value !== baseline[key as keyof PeopleRequest],
    ),
  ) as Partial<PeopleRequest>;
}
