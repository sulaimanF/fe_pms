import type { ParameterContainer } from "./parameterPenilaian";

export interface ModuleSummary {
  id: number;
  code: string;
  name: string;
}
export interface RelatedSurvey {
  id: number;
  title: string;
  code: string;
  status: string;
}
interface ModuleAttributes extends ModuleSummary {
  description: string | null;
  configuration: ParameterContainer | null;
  is_active: boolean;
  sort_order: number;
}
export interface Module extends ModuleAttributes {
  slug: string;
  template_modules?: (ModuleSummary & { module_id: number })[];
  survey_modules?: (RelatedSurvey & { module_id: number })[];
}
export interface TemplateModule extends ModuleAttributes {
  module_id: number;
  is_default: boolean;
  module?: ModuleSummary | null;
  survey_modules?: (RelatedSurvey & { template_module_id: number })[];
}
interface ModuleWriteAttributes {
  code: string;
  name: string;
  description: string | null;
  configuration: ParameterContainer | null;
  is_active: boolean;
  sort_order: number;
}
export interface ModuleRequest extends ModuleWriteAttributes {
  slug?: string;
}
export interface TemplateModuleRequest extends ModuleWriteAttributes {
  module_id: number;
  is_default: boolean;
}
export interface ModuleEntities {
  modules: Module;
  templates: TemplateModule;
}
export interface ModuleRequests {
  modules: ModuleRequest;
  templates: TemplateModuleRequest;
}
export type ModuleResource = keyof ModuleEntities;
