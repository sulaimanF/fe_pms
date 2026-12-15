import { z } from "zod";
import type { JobTitle, JobTitleRequest, JobTitleValues } from "@/types/jobTitle";

export const createJobTitleSchema = z.object({
  job_title: z.string().trim().min(1, "Job Title wajib diisi.").max(255, "Maksimal 255 karakter."),
  unit_kerja: z.string().trim().max(50, "Maksimal 50 karakter.").nullable(),
  unit_kerja_code: z.string().trim().max(50, "Maksimal 50 karakter.").nullable(),
  jenis_jabatan: z.string().trim().max(50, "Maksimal 50 karakter.").nullable(),
  is_active: z.boolean(),
});
export const updateJobTitleSchema = createJobTitleSchema.partial();

export const emptyJobTitle: JobTitleValues = {
  job_title: "", unit_kerja: "", unit_kerja_code: "", jenis_jabatan: "", is_active: true,
};
export const jobTitleValues = (row: JobTitle): JobTitleValues => ({
  job_title: row.job_title ?? "",
  unit_kerja: row.unit_kerja ?? "",
  unit_kerja_code: row.unit_kerja_code ?? "",
  jenis_jabatan: row.jenis_jabatan ?? "",
  is_active: row.is_active,
});
export const buildJobTitle = (values: JobTitleValues): JobTitleRequest => ({
  job_title: values.job_title.trim(),
  unit_kerja: values.unit_kerja.trim() || null,
  unit_kerja_code: values.unit_kerja_code.trim() || null,
  jenis_jabatan: values.jenis_jabatan.trim() || null,
  is_active: values.is_active,
});
export function jobTitleChanges(values: JobTitleValues, baseline: JobTitleValues) {
  const current = buildJobTitle(values), previous = buildJobTitle(baseline);
  return Object.fromEntries(Object.entries(current).filter(
    ([key, value]) => value !== previous[key as keyof JobTitleRequest],
  )) as Partial<JobTitleRequest>;
}
