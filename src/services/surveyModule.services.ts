import axios from "axios";
import api from "@/lib/axios";
import { assertApiSuccess, assertEntityResponse, collectPages, isValidEntityId } from "@/lib/managementApi";
import type { ApiResponse } from "@/types/common";
import type { ModuleLookup, TemplateModuleLookup, SurveyModule, SurveyModuleRequest, SurveyModuleWriteData } from "@/types/surveyModule";

async function readList<T extends { id: number }>(url: string, signal?: AbortSignal, params: Record<string, number> = {}) {
  return collectPages<T>(async (page) => {
    const response = assertApiSuccess((await api.get<ApiResponse<T[]>>(url, {
      signal, params: { ...params, page, per_page: 100 },
    })).data);
    if (!Array.isArray(response.data) || response.data.some((row) => !row || !isValidEntityId(row.id)))
      throw new Error("Respons daftar tidak valid.");
    return response;
  });
}

export const getSurveyModules = (signal?: AbortSignal, moduleId?: number) =>
  readList<SurveyModule>("/survey-modules", signal, moduleId === undefined ? {} : { module_id: moduleId });
export const getSurveyModulesModules = (signal?: AbortSignal) => readList<ModuleLookup>("/modules", signal);
export const getSurveyModulesTemplates = (signal?: AbortSignal) => readList<TemplateModuleLookup>("/template-modules", signal);

export async function getSurveyModule(id: number, signal?: AbortSignal) {
  if (!isValidEntityId(id)) throw new Error("ID Survey Module tidak valid.");
  const response = assertEntityResponse((await api.get<ApiResponse<SurveyModule>>(`/survey-modules/${id}`, { signal })).data);
  if (response.data.id !== id) throw new Error("Detail Survey Module tidak sesuai ID.");
  return response;
}

export class SurveyModuleUncertainError extends Error {
  constructor(public readonly entityId?: number) {
    super("Hasil penyimpanan belum dapat dipastikan. Periksa hasil sebelum mengirim operasi baru.");
    this.name = "SurveyModuleUncertainError";
  }
}

function comparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(comparable);
  if (value && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
    return entries.length ? Object.fromEntries(entries.map(([key, child]) => [key, comparable(child)])) : [];
  }
  return value;
}

export function surveyModuleMatches(row: object, payload: Partial<SurveyModuleRequest>) {
  return Object.entries(payload).every(([key, value]) =>
    JSON.stringify(comparable((row as Record<string, unknown>)[key])) === JSON.stringify(comparable(value)),
  );
}

const isRejection = (error: unknown) => axios.isAxiosError(error) && !!error.response &&
  [400, 401, 403, 404, 405, 409, 415, 422, 429].includes(error.response.status);

async function writeSurveyModule(payload: Partial<SurveyModuleRequest>, id?: number) {
  if (id !== undefined && !isValidEntityId(id)) throw new Error("ID Survey Module tidak valid.");
  let candidateId: number | undefined;
  try {
    const response = id === undefined
      ? await api.post<ApiResponse<SurveyModuleWriteData>>("/survey-modules", payload)
      : await api.put<ApiResponse<SurveyModuleWriteData>>(`/survey-modules/${id}`, payload);
    candidateId = isValidEntityId(response.data?.data?.id) ? response.data.data.id : undefined;
    if (response.status !== (id === undefined ? 201 : 200) || response.data?.success !== true ||
        !candidateId || (id !== undefined && candidateId !== id) || !surveyModuleMatches(response.data.data, payload))
      throw new SurveyModuleUncertainError(candidateId);
    return response.data;
  } catch (error: unknown) {
    if (axios.isCancel(error) || error instanceof SurveyModuleUncertainError || isRejection(error)) throw error;
    throw new SurveyModuleUncertainError(candidateId);
  }
}

export const createSurveyModule = (payload: SurveyModuleRequest) => writeSurveyModule(payload);
export const updateSurveyModule = (id: number, payload: Partial<SurveyModuleRequest>) => writeSurveyModule(payload, id);

export async function deleteSurveyModule(id: number) {
  if (!isValidEntityId(id)) throw new Error("ID Survey Module tidak valid.");
  try {
    const response = await api.delete<ApiResponse<null>>(`/survey-modules/${id}`);
    if (response.status !== 200 || response.data?.success !== true || response.data.data !== null)
      throw new SurveyModuleUncertainError(id);
    return response.data;
  } catch (error: unknown) {
    if (axios.isCancel(error) || error instanceof SurveyModuleUncertainError || isRejection(error)) throw error;
    throw new SurveyModuleUncertainError(id);
  }
}
