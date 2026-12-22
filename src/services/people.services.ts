import axios from "axios";
import api from "@/lib/axios";
import {
  assertApiSuccess,
  collectPages,
  isValidEntityId,
} from "@/lib/managementApi";
import type { ApiResponse } from "@/types/common";
import type {
  People,
  PeopleJobTitle,
  PeopleOutlet,
  PeopleKanwil,
  PeopleListParams,
  PeopleListResponse,
  PeoplePagination,
  PeopleRequest,
} from "@/types/people";

export const PEOPLE_AD_AVAILABLE = false;
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const nullableText = (value: unknown) =>
  value === null || typeof value === "string";
function isTitle(value: unknown): value is PeopleJobTitle {
  return (
    object(value) &&
    isValidEntityId(value.id) &&
    nullableText(value.job_title) &&
    typeof value.is_active === "boolean"
  );
}
function isOutlet(value: unknown): value is PeopleOutlet {
  if (
    !object(value) ||
    !isValidEntityId(value.id) ||
    typeof value.name !== "string" ||
    typeof value.code !== "string" ||
    typeof value.is_active !== "boolean"
  )
    return false;
  const unit = value.organization_unit;
  return (
    unit === null ||
    (object(unit) &&
      isValidEntityId(unit.id) &&
      (unit.parent_id === null || isValidEntityId(unit.parent_id)) &&
      typeof unit.name === "string" &&
      typeof unit.unit_type === "string")
  );
}
function isPerson(value: unknown): value is People {
  return (
    object(value) &&
    isValidEntityId(value.id) &&
    typeof value.name === "string" &&
    nullableText(value.nip) &&
    nullableText(value.position) &&
    isValidEntityId(value.job_title_id) &&
    isValidEntityId(value.outlet_id) &&
    ["manual", "ad"].includes(String(value.source)) &&
    typeof value.is_active === "boolean" &&
    (value.job_title === null || isTitle(value.job_title)) &&
    (value.outlet === null || isOutlet(value.outlet))
  );
}
function pagination(
  value: unknown,
  page: number,
  perPage: number,
): PeoplePagination {
  if (
    !object(value) ||
    value.current_page !== page ||
    value.per_page !== perPage ||
    typeof value.total !== "number" ||
    !Number.isSafeInteger(value.total) ||
    value.total < 0 ||
    !isValidEntityId(value.last_page) ||
    value.last_page !== Math.max(1, Math.ceil(value.total / perPage))
  )
    throw new Error("Pagination People tidak valid.");
  return {
    current_page: page,
    per_page: perPage,
    total: value.total,
    last_page: value.last_page,
  };
}
export const validPeopleParams = (params: PeopleListParams) =>
  isValidEntityId(params.page) &&
  Number.isSafeInteger(params.perPage) &&
  params.perPage >= 1 &&
  params.perPage <= 100 &&
  (params.search === undefined ||
    (typeof params.search === "string" && params.search.length <= 150));

export async function getPeople(
  params: PeopleListParams,
  signal?: AbortSignal,
): Promise<PeopleListResponse> {
  if (!validPeopleParams(params))
    throw new Error("Parameter daftar People tidak valid.");
  const response = assertApiSuccess(
    (
      await api.get<ApiResponse<People[]>>("/people", {
        signal,
        params: {
          page: params.page,
          per_page: params.perPage,
          search: params.search,
          sort_by: "id",
          sort_dir: "asc",
        },
      })
    ).data,
  );
  if (
    !Array.isArray(response.data) ||
    !response.data.every(isPerson) ||
    response.data.length > params.perPage
  )
    throw new Error("Respons daftar People tidak valid.");
  return {
    ...response,
    pagination: pagination(response.pagination, params.page, params.perPage),
  };
}
export async function getPeopleById(id: number, signal?: AbortSignal) {
  if (!isValidEntityId(id)) throw new Error("People ID tidak valid.");
  const response = assertApiSuccess(
    (await api.get<ApiResponse<People>>("/people/" + id, { signal })).data,
  );
  if (!isPerson(response.data) || response.data.id !== id)
    throw new Error("Detail tidak sesuai People ID.");
  return response;
}
function lookup<T extends { id: number }>(
  path: string,
  check: (value: unknown) => value is T,
  signal?: AbortSignal,
) {
  return collectPages<T>(async (page) => {
    const response = assertApiSuccess(
      (
        await api.get<ApiResponse<T[]>>(path, {
          signal,
          params: { page, per_page: 100 },
        })
      ).data,
    );
    if (!Array.isArray(response.data) || !response.data.every(check))
      throw new Error("Respons pilihan People tidak valid.");
    pagination(response.pagination, page, 100);
    return response;
  });
}
export const getPeopleJobTitles = (signal?: AbortSignal) =>
  lookup("/people/job-titles", isTitle, signal);
export const getPeopleOutlets = (signal?: AbortSignal) =>
  lookup("/people/outlets", isOutlet, signal);
export async function getPeopleKanwil(signal?: AbortSignal) {
  const response = assertApiSuccess(
    (await api.get<ApiResponse<PeopleKanwil[]>>("/people/kanwil", { signal }))
      .data,
  );
  if (
    !Array.isArray(response.data) ||
    !response.data.every(
      (row) =>
        object(row) &&
        isValidEntityId(row.id) &&
        typeof row.name === "string" &&
        typeof row.code === "string",
    )
  )
    throw new Error("Respons Kanwil tidak valid.");
  return response;
}
export class PeopleWriteUncertainError extends Error {
  constructor(public readonly entityId?: number) {
    super(
      "Hasil penyimpanan belum dapat dipastikan. Periksa hasil sebelum mencoba kembali.",
    );
    this.name = "PeopleWriteUncertainError";
  }
}
export const peopleMatches = (
  person: People,
  payload: Partial<PeopleRequest>,
) =>
  Object.entries(payload).every(
    ([key, value]) => person[key as keyof PeopleRequest] === value,
  );

async function writePeople(
  operation: "create" | "update" | "delete",
  payload: Partial<PeopleRequest>,
  id?: number,
) {
  if (operation !== "create" && !isValidEntityId(id))
    throw new Error("People ID tidak valid.");
  let candidateId = id;
  try {
    const response =
      operation === "create"
        ? await api.post<ApiResponse<People>>("/people", payload)
        : operation === "update"
          ? await api.patch<ApiResponse<People>>("/people/" + id, payload)
          : await api.delete<ApiResponse<null>>("/people/" + id);
    const body = response.data;
    const expectedStatus = operation === "create" ? 201 : 200;
    if (
      response.status !== expectedStatus ||
      body?.success !== true ||
      body.http_code !== expectedStatus
    )
      throw new PeopleWriteUncertainError(candidateId);
    if (operation === "delete") {
      if (body.data !== null) throw new PeopleWriteUncertainError(candidateId);
    } else {
      if (object(body.data) && isValidEntityId(body.data.id))
        candidateId = body.data.id;
      if (
        !isPerson(body.data) ||
        (id !== undefined && body.data.id !== id) ||
        (operation === "create" && body.data.source !== "manual") ||
        !peopleMatches(body.data, payload)
      )
        throw new PeopleWriteUncertainError(candidateId);
    }
    return body;
  } catch (error: unknown) {
    if (error instanceof PeopleWriteUncertainError) throw error;
    if (
      axios.isAxiosError(error) &&
      error.response &&
      [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(
        error.response.status,
      )
    )
      throw error;
    throw new PeopleWriteUncertainError(candidateId);
  }
}
export const createPeople = (payload: PeopleRequest) =>
  writePeople("create", payload);
export const updatePeople = (id: number, payload: Partial<PeopleRequest>) =>
  writePeople("update", payload, id);
export const deletePeople = (id: number) => writePeople("delete", {}, id);
