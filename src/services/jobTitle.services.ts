import axios from "axios";
import api from "@/lib/axios";
import {
  assertApiSuccess,
  assertEntityResponse,
  collectPages,
  isValidEntityId,
} from "@/lib/managementApi";
import type { ApiResponse } from "@/types/common";
import type {
  JobTitle,
  JobTitleFilters,
  JobTitleListParams,
  JobTitleListResponse,
  JobTitlePagination,
  JobTitleRequest,
} from "@/types/jobTitle";

function isJobTitle(value: unknown): value is JobTitle {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    isValidEntityId(row.id) &&
    typeof row.is_active === "boolean" &&
    ["job_title", "unit_kerja", "unit_kerja_code", "jenis_jabatan"].every(
      (key) => row[key] === null || typeof row[key] === "string",
    )
  );
}
export function getJobTitles(
  filters: JobTitleFilters = {},
  signal?: AbortSignal,
) {
  // Recovery may need every matching page; the list UI uses getJobTitlesPage.
  return collectPages<JobTitle>((page) =>
    getJobTitlesPage({ ...filters, page, perPage: 100 }, signal),
  );
}

export function validJobTitleListParams(params: JobTitleListParams) {
  return (
    isValidEntityId(params.page) &&
    Number.isSafeInteger(params.perPage) &&
    params.perPage >= 1 &&
    params.perPage <= 100 &&
    (params.search === undefined ||
      (typeof params.search === "string" && params.search.length <= 255)) &&
    (params.unit_kerja_code === undefined ||
      (typeof params.unit_kerja_code === "string" &&
        params.unit_kerja_code.length <= 50)) &&
    (params.jenis_jabatan === undefined ||
      (typeof params.jenis_jabatan === "string" &&
        params.jenis_jabatan.length <= 50)) &&
    (params.is_active === undefined || typeof params.is_active === "boolean")
  );
}

function readPagination(
  value: unknown,
  params: JobTitleListParams,
): JobTitlePagination {
  if (!value || typeof value !== "object")
    throw new Error("Pagination Job Title tidak valid.");
  const row = value as Record<string, unknown>;
  if (
    row.current_page !== params.page ||
    row.per_page !== params.perPage ||
    typeof row.total !== "number" ||
    !Number.isSafeInteger(row.total) ||
    row.total < 0 ||
    !isValidEntityId(row.last_page) ||
    row.last_page !== Math.max(1, Math.ceil(row.total / params.perPage))
  )
    throw new Error("Pagination Job Title tidak valid.");
  return {
    current_page: params.page,
    per_page: params.perPage,
    total: row.total,
    last_page: row.last_page,
  };
}

export async function getJobTitlesPage(
  params: JobTitleListParams,
  signal?: AbortSignal,
): Promise<JobTitleListResponse> {
  if (!validJobTitleListParams(params))
    throw new Error("Parameter halaman Job Title tidak valid.");
  const { page, perPage, ...filters } = params;
  const response = assertApiSuccess(
    (
      await api.get<ApiResponse<JobTitle[]>>("/job-titles", {
        signal,
        params: { ...filters, page, per_page: perPage },
      })
    ).data,
  );
  if (
    !Array.isArray(response.data) ||
    !response.data.every(isJobTitle) ||
    response.data.length > perPage
  )
    throw new Error("Respons daftar Job Title tidak valid.");
  return {
    ...response,
    pagination: readPagination(response.pagination, params),
  };
}
export async function getJobTitle(id: number, signal?: AbortSignal) {
  if (!isValidEntityId(id)) throw new Error("ID Job Title tidak valid.");
  const response = assertEntityResponse(
    (await api.get<ApiResponse<JobTitle>>(`/job-titles/${id}`, { signal }))
      .data,
  );
  if (!isJobTitle(response.data) || response.data.id !== id)
    throw new Error("Detail Job Title tidak sesuai.");
  return response;
}
export class JobTitleUncertainError extends Error {
  constructor(public readonly entityId?: number) {
    super(
      "Hasil penyimpanan belum dapat dipastikan. Periksa hasil sebelum mengulang tindakan.",
    );
    this.name = "JobTitleUncertainError";
  }
}
export const jobTitleMatches = (
  row: JobTitle,
  payload: Partial<JobTitleRequest>,
) =>
  Object.entries(payload).every(
    ([key, value]) => row[key as keyof JobTitleRequest] === value,
  );

async function writeJobTitle(payload: Partial<JobTitleRequest>, id?: number) {
  if (id !== undefined && !isValidEntityId(id))
    throw new Error("ID Job Title tidak valid.");
  let candidateId: number | undefined;
  try {
    const response =
      id === undefined
        ? await api.post<ApiResponse<JobTitle>>("/job-titles", payload)
        : await api.put<ApiResponse<JobTitle>>(`/job-titles/${id}`, payload);
    const row = response.data?.data;
    candidateId = isValidEntityId(row?.id) ? row.id : undefined;
    if (
      response.status !== (id === undefined ? 201 : 200) ||
      response.data?.success !== true ||
      !isJobTitle(row) ||
      (id !== undefined && row.id !== id) ||
      !jobTitleMatches(row, payload)
    )
      throw new JobTitleUncertainError(candidateId);
    return response.data;
  } catch (error: unknown) {
    if (error instanceof JobTitleUncertainError) throw error;
    if (
      axios.isAxiosError(error) &&
      error.response &&
      [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(
        error.response.status,
      )
    )
      throw error;
    throw new JobTitleUncertainError(candidateId);
  }
}
export const createJobTitle = (payload: JobTitleRequest) =>
  writeJobTitle(payload);
export const updateJobTitle = (id: number, payload: Partial<JobTitleRequest>) =>
  writeJobTitle(payload, id);
export class JobTitleDeleteUncertainError extends JobTitleUncertainError {
  constructor(id: number) {
    super(id);
    this.message =
      "Hasil penghapusan belum dapat dipastikan. Periksa hasil sebelum mengulang tindakan.";
    this.name = "JobTitleDeleteUncertainError";
  }
}

export async function deleteJobTitle(id: number) {
  if (!isValidEntityId(id)) throw new Error("ID Job Title tidak valid.");
  try {
    const response = await api.delete<ApiResponse<null>>(`/job-titles/${id}`);
    if (
      response.status !== 200 ||
      response.data?.success !== true ||
      response.data.http_code !== 200 ||
      response.data.data !== null
    )
      throw new JobTitleDeleteUncertainError(id);
    return response.data;
  } catch (error: unknown) {
    if (error instanceof JobTitleDeleteUncertainError) throw error;
    if (
      axios.isAxiosError(error) &&
      error.response &&
      [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(
        error.response.status,
      )
    )
      throw error;
    throw new JobTitleDeleteUncertainError(id);
  }
}
