import axios from "axios";
import api from "@/lib/axios";
import { assertApiSuccess, assertEntityResponse, collectPages, isValidEntityId } from "@/lib/managementApi";
import type { ApiResponse } from "@/types/common";
import type { JobTitle, JobTitleFilters, JobTitleRequest } from "@/types/jobTitle";

function isJobTitle(value: unknown): value is JobTitle {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return isValidEntityId(row.id) && typeof row.is_active === "boolean" &&
    ["job_title", "unit_kerja", "unit_kerja_code", "jenis_jabatan"].every(
      (key) => row[key] === null || typeof row[key] === "string",
    );
}
export function getJobTitles(filters: JobTitleFilters = {}, signal?: AbortSignal) {
  return collectPages<JobTitle>(async (page) => {
    const response = assertApiSuccess((await api.get<ApiResponse<JobTitle[]>>("/job-titles", {
      signal, params: { ...filters, page, per_page: 100 },
    })).data);
    if (!Array.isArray(response.data) || !response.data.every(isJobTitle))
      throw new Error("Respons daftar Job Title tidak valid.");
    return response;
  });
}
export async function getJobTitle(id: number, signal?: AbortSignal) {
  if (!isValidEntityId(id)) throw new Error("ID Job Title tidak valid.");
  const response = assertEntityResponse((await api.get<ApiResponse<JobTitle>>(`/job-titles/${id}`, { signal })).data);
  if (!isJobTitle(response.data) || response.data.id !== id)
    throw new Error("Detail Job Title tidak sesuai.");
  return response;
}
export class JobTitleUncertainError extends Error {
  constructor(public readonly entityId?: number) {
    super("Hasil penyimpanan belum dapat dipastikan. Periksa hasil sebelum mengulang tindakan.");
    this.name = "JobTitleUncertainError";
  }
}
export const jobTitleMatches = (row: JobTitle, payload: Partial<JobTitleRequest>) =>
  Object.entries(payload).every(([key, value]) => row[key as keyof JobTitleRequest] === value);

async function writeJobTitle(payload: Partial<JobTitleRequest>, id?: number, deactivate = false) {
  if (id !== undefined && !isValidEntityId(id)) throw new Error("ID Job Title tidak valid.");
  let candidateId: number | undefined;
  try {
    const response = deactivate
      ? await api.post<ApiResponse<JobTitle>>(`/job-titles/${id}/deactivate`)
      : id === undefined
        ? await api.post<ApiResponse<JobTitle>>("/job-titles", payload)
        : await api.put<ApiResponse<JobTitle>>(`/job-titles/${id}`, payload);
    const row = response.data?.data;
    candidateId = isValidEntityId(row?.id) ? row.id : undefined;
    if (response.status !== (id === undefined ? 201 : 200) || response.data?.success !== true ||
      !isJobTitle(row) || (id !== undefined && row.id !== id) ||
      !jobTitleMatches(row, deactivate ? { is_active: false } : payload))
      throw new JobTitleUncertainError(candidateId);
    return response.data;
  } catch (error: unknown) {
    if (error instanceof JobTitleUncertainError) throw error;
    if (axios.isAxiosError(error) && error.response &&
      [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(error.response.status)) throw error;
    throw new JobTitleUncertainError(candidateId);
  }
}
export const createJobTitle = (payload: JobTitleRequest) => writeJobTitle(payload);
export const updateJobTitle = (id: number, payload: Partial<JobTitleRequest>) => writeJobTitle(payload, id);
export const deactivateJobTitle = (id: number) => writeJobTitle({}, id, true);
