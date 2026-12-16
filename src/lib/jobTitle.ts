import axios from "axios";
import type { ZodError } from "zod";
import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, requestInSession } from "@/lib/session";
import { readRequestFailure } from "@/lib/managementForm";
import { getJobTitle, getJobTitles, jobTitleMatches } from "@/services/jobTitle.services";
import type { JobTitleAttempt } from "@/types/jobTitle";

export const jobTitleRoot = "/jobTitle";
export const jobTitleMessage = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : fallback;
export const jobTitleValidationErrors = (error: ZodError) => Object.fromEntries(
  error.issues.map((issue) => [String(issue.path[0] ?? "root"), issue.message]),
);
export function jobTitleRequestErrors(error: unknown) {
  const failure = readRequestFailure(error);
  const body: unknown = axios.isAxiosError(error) ? error.response?.data : undefined;
  const message = body && typeof body === "object" && "message" in body ? body.message : undefined;
  return {
    ...failure.fields,
    root: failure.status === 401 ? "Sesi tidak berlaku."
      : failure.status === 403 ? "Akses ditolak. Isian tetap dipertahankan."
        : jobTitleMessage(message, failure.status === 422 ? "Periksa isian yang ditolak backend."
          : "Operasi belum dapat diselesaikan. Isian tetap dipertahankan."),
  };
}
export async function checkJobTitleResult(attempt: JobTitleAttempt) {
  const context = captureSession(), controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    if (attempt.id !== undefined) {
      const response = await requestInSession(context.id, async () => {
        assertAccess(context.id, ACCESS.jobTitleDetail);
        try {
          return await getJobTitle(attempt.id!, controller.signal);
        } catch (error: unknown) {
          if (attempt.operation === "delete" && axios.isAxiosError(error) && error.response?.status === 404) {
            assertAccess(context.id, ACCESS.jobTitleDetail);
            return null;
          }
          throw error;
        }
      });
      if (attempt.operation === "delete")
        return response === null
          ? "Job Title tidak tersedia melalui endpoint detail (404). Respons penghapusan sebelumnya tetap belum terkonfirmasi; tindakan tidak diulang. Muat ulang daftar untuk melihat data terkini."
          : "Job Title masih tersedia. Hasil penghapusan sebelumnya masih belum pasti; tindakan tidak diulang.";
      if (!response) throw new Error("Detail Job Title tidak tersedia.");
      return jobTitleMatches(response.data, attempt.payload)
        ? "Data terkini sesuai snapshot percobaan. Respons operasi sebelumnya tetap belum terkonfirmasi; penyimpanan tidak diulang."
        : "Data terkini belum sesuai snapshot. Hasil operasi sebelumnya masih belum pasti; penyimpanan tidak diulang.";
    }
    const response = await requestInSession(context.id, () => {
      assertAccess(context.id, ACCESS.jobTitleList);
      return getJobTitles({ search: attempt.payload.job_title }, controller.signal);
    });
    const matches = response.data.filter((row) => row.job_title === attempt.payload.job_title);
    return matches.length
      ? "Ditemukan " + matches.length + " Job Title dengan nama yang sama. Nama bukan identitas unik; hasil create masih belum pasti. Periksa daftar sebelum membuat data lain."
      : "Data belum ditemukan. Ini bukan bukti create gagal atau sudah selesai diproses; hasil masih belum pasti.";
  } finally { clearTimeout(timer); }
}
