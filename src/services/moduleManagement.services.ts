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
  ModuleEntities,
  ModuleResource,
  ModuleRequests,
  ModuleRequest,
  TemplateModuleRequest,
} from "@/types/moduleManagement";

const endpoints = {
  modules: "/modules",
  templates: "/template-modules",
} as const;
export async function getModuleList<R extends ModuleResource>(
  resource: R,
  signal?: AbortSignal,
) {
  return collectPages<ModuleEntities[R]>(async (page) => {
    const response = assertApiSuccess(
      (
        await api.get<ApiResponse<ModuleEntities[R][]>>(endpoints[resource], {
          signal,
          params: { page, per_page: 100 },
        })
      ).data,
    );
    if (
      !Array.isArray(response.data) ||
      response.data.some((row) => !row || !isValidEntityId(row.id))
    )
      throw new Error("Respons daftar tidak valid.");
    return response;
  });
}
export async function getModuleDetail<R extends ModuleResource>(
  resource: R,
  id: number,
  signal?: AbortSignal,
) {
  if (!isValidEntityId(id)) throw new Error("ID tidak valid.");
  const response = assertEntityResponse(
    (
      await api.get<ApiResponse<ModuleEntities[R]>>(
        `${endpoints[resource]}/${id}`,
        { signal },
      )
    ).data,
  );
  if (response.data.id !== id) throw new Error("Detail tidak sesuai ID.");
  return response;
}
export class ModuleWriteUncertainError extends Error {
  constructor(public readonly entityId?: number) {
    super(
      "Hasil penyimpanan belum dapat dipastikan. Periksa hasil sebelum mengirim operasi baru.",
    );
    this.name = "ModuleWriteUncertainError";
  }
}
function comparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(comparable);
  if (value && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return entries.length
      ? Object.fromEntries(
          entries.map(([key, child]) => [key, comparable(child)]),
        )
      : [];
  }
  return value;
}
export function moduleMatches(row: object, payload: object) {
  return Object.entries(payload).every(
    ([key, value]) =>
      JSON.stringify(comparable((row as Record<string, unknown>)[key])) ===
      JSON.stringify(comparable(value)),
  );
}
const isRejection = (error: unknown) =>
  axios.isAxiosError(error) &&
  !!error.response &&
  [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(error.response.status);
async function writeModule<R extends ModuleResource>(
  resource: R,
  payload: Partial<ModuleRequests[R]>,
  id?: number,
) {
  if (id !== undefined && !isValidEntityId(id))
    throw new Error("ID tidak valid.");
  let candidateId: number | undefined;
  try {
    const response =
      id === undefined
        ? await api.post<ApiResponse<ModuleEntities[R]>>(
            endpoints[resource],
            payload,
          )
        : await api.put<ApiResponse<ModuleEntities[R]>>(
            `${endpoints[resource]}/${id}`,
            payload,
          );
    candidateId = isValidEntityId(response.data?.data?.id)
      ? response.data.data.id
      : undefined;
    if (
      response.status !== (id === undefined ? 201 : 200) ||
      response.data?.success !== true ||
      !candidateId ||
      (id !== undefined && candidateId !== id) ||
      !moduleMatches(response.data.data, payload)
    )
      throw new ModuleWriteUncertainError(candidateId);
    return response.data;
  } catch (error: unknown) {
    if (
      axios.isCancel(error) ||
      error instanceof ModuleWriteUncertainError ||
      isRejection(error)
    )
      throw error;
    throw new ModuleWriteUncertainError(candidateId);
  }
}
export const createModule = (payload: ModuleRequest) =>
  writeModule("modules", payload);
export const updateModule = (id: number, payload: Partial<ModuleRequest>) =>
  writeModule("modules", payload, id);
export const createTemplateModule = (payload: TemplateModuleRequest) =>
  writeModule("templates", payload);
export const updateTemplateModule = (
  id: number,
  payload: Partial<TemplateModuleRequest>,
) => writeModule("templates", payload, id);
export async function deleteModuleEntity(resource: ModuleResource, id: number) {
  if (!isValidEntityId(id)) throw new Error("ID tidak valid.");
  try {
    const response = await api.delete<ApiResponse<null>>(
      `${endpoints[resource]}/${id}`,
    );
    if (
      response.status !== 200 ||
      response.data?.success !== true ||
      response.data.data !== null
    )
      throw new ModuleWriteUncertainError(id);
    return response.data;
  } catch (error: unknown) {
    if (
      axios.isCancel(error) ||
      error instanceof ModuleWriteUncertainError ||
      isRejection(error)
    )
      throw error;
    throw new ModuleWriteUncertainError(id);
  }
}
