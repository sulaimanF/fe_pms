import type { ParameterContainer, SurveyContext } from "./parameterPenilaian";

export const SURVEY_FORM_TYPES = [
  "questionnaire", "survey", "feedback", "evaluation", "registration", "assessment",
] as const;

export interface ModuleLookup {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
}

export interface TemplateModuleLookup extends ModuleLookup {
  module_id: number;
  module?: Pick<ModuleLookup, "id" | "name" | "code"> | null;
}

export interface SurveyModule extends SurveyContext {
  form_type: typeof SURVEY_FORM_TYPES[number];
  description: string | null;
  configuration: ParameterContainer | null;
  version: number;
  start_at: string | null;
  end_at: string | null;
  published_at?: string | null;
  sort_order: number;
  module?: Pick<ModuleLookup, "id" | "name" | "code"> | null;
  template_module?: Pick<TemplateModuleLookup, "id" | "module_id" | "name" | "code"> | null;
}

export interface SurveyModuleRequest {
  module_id: number;
  template_module_id: number;
  code: string;
  title: string;
  form_type: typeof SURVEY_FORM_TYPES[number];
  description: string | null;
  configuration: ParameterContainer | null;
  version: number;
  start_at: string | null;
  end_at: string | null;
  sort_order: number;
}

export type SurveyModuleWriteData = Pick<SurveyModule, "id"> & Partial<SurveyModule>;
