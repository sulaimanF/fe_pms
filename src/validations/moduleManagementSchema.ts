import { z } from "zod";
import {
  parseParameterJson,
  parameterChanges,
} from "./parameterPenilaianSchema";
import type {
  Module,
  TemplateModule,
  ModuleRequest,
  TemplateModuleRequest,
} from "@/types/moduleManagement";

const fields = {
  code: z.string().trim().min(1, "Kode wajib diisi.").max(50),
  name: z.string().trim().min(1, "Nama wajib diisi.").max(150),
  description: z.string(),
  configuration: z.string().refine((value) => {
    try {
      parseParameterJson(value);
      return true;
    } catch {
      return false;
    }
  }, "Konfigurasi harus berupa JSON object atau array yang valid."),
  is_active: z.boolean(),
  sort_order: z
    .string()
    .refine(
      (value) =>
        /^\d+$/.test(value) &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) <= 2147483647,
      "Urutan harus integer non-negatif dalam batas database.",
    ),
};
export const createModuleSchema = z.object({
  ...fields,
  slug: z.string().trim().max(150),
});
export const updateModuleSchema = createModuleSchema.extend({
  slug: z.string().trim().min(1, "Slug tidak dapat dikosongkan.").max(150),
});
export const createTemplateModuleSchema = z.object({
  ...fields,
  module_id: z
    .string()
    .refine(
      (value) =>
        /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)),
      "Pilih Module yang valid.",
    ),
  is_default: z.boolean(),
});
export const updateTemplateModuleSchema = createTemplateModuleSchema;
export type ModuleValues = z.infer<typeof createModuleSchema>;
export type TemplateModuleValues = z.infer<typeof createTemplateModuleSchema>;
const initial = {
  code: "",
  name: "",
  description: "",
  configuration: "",
  is_active: true,
  sort_order: "0",
};
export const emptyModule: ModuleValues = { ...initial, slug: "" };
export const emptyTemplateModule: TemplateModuleValues = {
  ...initial,
  module_id: "",
  is_default: false,
};
const attributes = (row: Module | TemplateModule) => ({
  code: row.code,
  name: row.name,
  description: row.description ?? "",
  configuration:
    row.configuration === null
      ? ""
      : JSON.stringify(row.configuration, null, 2),
  is_active: row.is_active,
  sort_order: String(row.sort_order),
});
export const moduleValues = (row: Module): ModuleValues => ({
  ...attributes(row),
  slug: row.slug,
});
export const templateModuleValues = (
  row: TemplateModule,
): TemplateModuleValues => ({
  ...attributes(row),
  module_id: String(row.module_id),
  is_default: row.is_default,
});
const payloadAttributes = (value: ModuleValues | TemplateModuleValues) => ({
  code: value.code,
  name: value.name,
  description: value.description.trim() || null,
  configuration: parseParameterJson(value.configuration),
  is_active: value.is_active,
  sort_order: Number(value.sort_order),
});
export const buildModule = (value: ModuleValues): ModuleRequest => ({
  ...payloadAttributes(value),
  ...(value.slug ? { slug: value.slug } : {}),
});
export const buildTemplateModule = (
  value: TemplateModuleValues,
): TemplateModuleRequest => ({
  ...payloadAttributes(value),
  module_id: Number(value.module_id),
  is_default: value.is_default,
});
export const moduleChanges = (value: ModuleValues, baseline: ModuleValues) =>
  parameterChanges(buildModule(value), buildModule(baseline));
export function templateModuleChanges(
  value: TemplateModuleValues,
  baseline: TemplateModuleValues,
) {
  const current = buildTemplateModule(value);
  const changes = parameterChanges(current, buildTemplateModule(baseline));
  // Run the existing per-module unique validation before a module move reaches the DB constraint.
  if (changes.module_id !== undefined) changes.code = current.code;
  return changes;
}
