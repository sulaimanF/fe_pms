"use client";

import ParameterFields from "./ParameterFields";
import { moduleCommonFields } from "./moduleFieldDefinitions";
import type { Module } from "@/types/moduleManagement";
import type { TemplateModuleValues } from "@/validations/moduleManagementSchema";

export default function TemplateModuleFields({
  values,
  modules,
  ready,
  loading = false,
  currentLabel,
  errors,
  disabled,
  onChange,
}: {
  values: TemplateModuleValues;
  modules: Module[];
  ready: boolean;
  loading?: boolean;
  currentLabel?: string;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (name: string, value: string | boolean) => void;
}) {
  const options = modules.map((row) => ({
    value: String(row.id),
    label: row.name + " (" + row.code + ")",
  }));
  if (
    values.module_id &&
    currentLabel &&
    !options.some((row) => row.value === values.module_id)
  )
    options.push({
      value: values.module_id,
      label: currentLabel + " (tersimpan)",
    });
  return (
    <ParameterFields
      values={values}
      fields={[
        {
          name: "module_id",
          label: "Module",
          kind: "select",
          required: true,
          options,
          readOnly: !ready,
          help: loading ? "Memuat pilihan Module..." : undefined,
        },
        ...moduleCommonFields,
        { name: "is_default", label: "Template Default", kind: "boolean" },
      ]}
      errors={errors}
      disabled={disabled}
      onChange={onChange}
    />
  );
}
