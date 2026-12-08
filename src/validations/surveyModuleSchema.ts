import { z } from "zod";
import { SURVEY_FORM_TYPES } from "@/types/surveyModule";
import type { SurveyModule, SurveyModuleRequest } from "@/types/surveyModule";
import { parseParameterJson, parameterChanges } from "./parameterPenilaianSchema";

const id = z.string().refine((value) => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)), "Pilih data yang valid.");
const integer = (minimum: number) => z.string().refine((value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= minimum && Number(value) <= 2147483647, "Isi angka bulat dalam batas yang diizinkan.");
const configuration = z.object({
  instructions: z.string().max(5000).nullable().optional(),
  success_message: z.string().max(1000).nullable().optional(),
  settings: z.object({
    allow_drafts: z.boolean().optional(), allow_multiple_submissions: z.boolean().optional(),
    show_progress: z.boolean().optional(), review_workflow: z.boolean().optional(),
    allowed_roles: z.array(z.string()).optional(),
  }).passthrough().nullable().optional(),
  rules: z.array(z.object({
    type: z.literal("at_least_one"), questions: z.array(z.string().max(50)).min(1),
    message: z.string().max(255).nullable().optional(),
  }).passthrough()).nullable().optional(),
}).passthrough();

function validConfiguration(value: string) {
  try {
    const parsed = parseParameterJson(value);
    return parsed === null || Array.isArray(parsed) || configuration.safeParse(parsed).success;
  } catch { return false; }
}

function validDate(value: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(value)) return false;
  const normalized = value.replace(" ", "T");
  const time = Date.parse(normalized + "Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === normalized;
}

const base = z.object({
  module_id: id, template_module_id: id,
  code: z.string().trim().min(1, "Wajib diisi.").max(50),
  title: z.string().trim().min(1, "Wajib diisi.").max(200),
  form_type: z.enum(SURVEY_FORM_TYPES), description: z.string(),
  configuration: z.string().refine(validConfiguration, "Configuration JSON tidak sesuai struktur backend."),
  version: integer(1), sort_order: integer(0),
  start_at: z.string().trim().refine(validDate, "Gunakan YYYY-MM-DD HH:mm:ss yang valid."),
  end_at: z.string().trim().refine(validDate, "Gunakan YYYY-MM-DD HH:mm:ss yang valid."),
}).superRefine((value, context) => {
  if (value.end_at && (!value.start_at || value.end_at.replace("T", " ") < value.start_at.replace("T", " ")))
    context.addIssue({ code: "custom", path: ["end_at"], message: "Tanggal selesai memerlukan tanggal mulai dan tidak boleh lebih awal." });
});

const dateOnly = z.string().trim().refine(
  (value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && validDate(value + " 00:00:00")),
  "Pilih tanggal yang valid.",
);
export const createSurveyModuleSchema = base.safeExtend({ start_at: dateOnly, end_at: dateOnly });
export const updateSurveyModuleSchema = base;
export type SurveyModuleValues = z.infer<typeof base>;
export const emptySurveyModule: SurveyModuleValues = {
  module_id: "", template_module_id: "", code: "", title: "", form_type: "questionnaire",
  description: "", configuration: "", version: "1", sort_order: "0", start_at: "", end_at: "",
};
export const surveyModuleValues = (row: SurveyModule): SurveyModuleValues => ({
  module_id: String(row.module_id), template_module_id: row.template_module_id === null ? "" : String(row.template_module_id),
  code: row.code, title: row.title, form_type: row.form_type, description: row.description ?? "",
  configuration: row.configuration === null ? "" : JSON.stringify(row.configuration, null, 2),
  version: String(row.version), sort_order: String(row.sort_order), start_at: row.start_at ?? "", end_at: row.end_at ?? "",
});
const requestDate = (value: string) => !value ? null
  : /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + " 00:00:00" : value.replace("T", " ");
export const buildSurveyModule = (value: SurveyModuleValues): SurveyModuleRequest => ({
  module_id: Number(value.module_id), template_module_id: Number(value.template_module_id), code: value.code, title: value.title,
  form_type: value.form_type, description: value.description.trim() || null, configuration: parseParameterJson(value.configuration),
  version: Number(value.version), sort_order: Number(value.sort_order),
  start_at: requestDate(value.start_at), end_at: requestDate(value.end_at),
});
export function surveyModuleChanges(value: SurveyModuleValues, baseline: SurveyModuleValues) {
  const current = buildSurveyModule(value);
  const changes = parameterChanges(current, buildSurveyModule(baseline));
  // Laravel's end_at rule compares against start_at in this request.
  if (changes.end_at != null && current.start_at !== null) changes.start_at = current.start_at;
  return changes;
}
