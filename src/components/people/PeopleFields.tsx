"use client";

import { Controller, useWatch } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { usePeopleLookups } from "@/hooks/usePeople";
import { peopleReadRejected } from "@/lib/people";
import type { PeopleFormValues } from "@/validations/peopleSchema";
import type { People } from "@/types/people";
import PeopleSelect from "./PeopleSelect";

export default function PeopleFields({
  form,
  lookups,
  identityEditable,
  disabled = false,
  existing,
}: {
  form: UseFormReturn<PeopleFormValues>;
  lookups: ReturnType<typeof usePeopleLookups>;
  identityEditable: boolean;
  disabled?: boolean;
  existing?: People;
}) {
  const titleId = useWatch({ control: form.control, name: "jobTitleId" });
  const outletId = useWatch({ control: form.control, name: "outletId" });
  const titles =
    lookups.allowed && !peopleReadRejected(lookups.titles.error)
      ? (lookups.titles.data?.data ?? []).filter(
          (item) => item.is_active && !item.deleted_at,
        )
      : [];
  const outlets =
    lookups.allowed && !peopleReadRejected(lookups.outlets.error)
      ? (lookups.outlets.data?.data ?? []).filter(
          (item) => item.is_active && !item.deleted_at,
        )
      : [];
  const titleOptions = titles.map((item) => ({
    value: String(item.id),
    label: item.job_title ?? "Job Title tanpa nama",
  }));
  const outletOptions = outlets.map((item) => ({
    value: String(item.id),
    label: item.name + " (" + item.code + ")",
  }));
  const codeOptions = outlets.map((item) => ({
    value: String(item.id),
    label: item.code,
  }));
  if (titleId && !titleOptions.some((item) => item.value === titleId))
    titleOptions.unshift({
      value: titleId,
      label:
        existing?.job_title?.job_title ?? "Job Title tersimpan tidak tersedia",
    });
  if (outletId && !outletOptions.some((item) => item.value === outletId)) {
    outletOptions.unshift({
      value: outletId,
      label: existing?.outlet?.name ?? "Outlet tersimpan tidak tersedia",
    });
    codeOptions.unshift({
      value: outletId,
      label: existing?.outlet?.code ?? "Kode tersimpan tidak tersedia",
    });
  }
  const titleUnavailable =
    !lookups.allowed || !lookups.titles.data || !!lookups.titles.error;
  const outletUnavailable =
    !lookups.allowed || !lookups.outlets.data || !!lookups.outlets.error;
  return (
    <fieldset disabled={disabled} className="grid gap-5 md:grid-cols-2">
      {(
        [
          ["name", "Nama", 150],
          ["nip", "NIP", 100],
          ["position", "Jabatan", 255],
        ] as const
      ).map(([name, label, maxLength]) => (
        <div key={name} className="space-y-1">
          <label htmlFor={"people-" + name} className="text-sm">
            {label}
            {name === "name" ? " *" : ""}
          </label>
          <Input
            id={"people-" + name}
            {...form.register(name)}
            maxLength={maxLength}
            readOnly={!identityEditable}
            disabled={disabled}
            aria-invalid={!!form.formState.errors[name]}
            aria-describedby={"people-" + name + "-error"}
          />
          <p
            id={"people-" + name + "-error"}
            role="alert"
            className="text-sm text-red-600"
          >
            {form.formState.errors[name]?.message}
          </p>
        </div>
      ))}
      <div className="space-y-1">
        <Controller
          control={form.control}
          name="jobTitleId"
          render={({ field }) => (
            <PeopleSelect
              id="people-job-title"
              label="Job Title"
              required
              value={field.value}
              options={titleOptions}
              disabled={disabled || titleUnavailable}
              onChange={(value) => {
                if (!value || titles.some((item) => String(item.id) === value))
                  field.onChange(value);
              }}
            />
          )}
        />
        <p role="alert" className="text-sm text-red-600">
          {form.formState.errors.jobTitleId?.message}
        </p>
        {lookups.allowed && !lookups.titles.error && lookups.titles.isPending && (
          <p role="status" className="text-sm">
            Memuat Job Title...
          </p>
        )}
      </div>
      <div className="space-y-1">
        <Controller
          control={form.control}
          name="outletId"
          render={({ field }) => (
            <PeopleSelect
              id="people-outlet"
              label="Lokasi Outlet"
              required
              value={field.value}
              options={outletOptions}
              disabled={disabled || !identityEditable || outletUnavailable}
              onChange={(value) => {
                if (!value || outlets.some((item) => String(item.id) === value))
                  field.onChange(value);
              }}
            />
          )}
        />
        <p role="alert" className="text-sm text-red-600">
          {form.formState.errors.outletId?.message}
        </p>
        {lookups.allowed && !lookups.outlets.error && lookups.outlets.isPending && (
          <p role="status" className="text-sm">
            Memuat Outlet...
          </p>
        )}
      </div>
      <Controller
        control={form.control}
        name="outletId"
        render={({ field }) => (
          <PeopleSelect
            id="people-outlet-code"
            label="Kode Outlet"
            required
            value={field.value}
            options={codeOptions}
            disabled={disabled || !identityEditable || outletUnavailable}
            onChange={(value) => {
              if (!value || outlets.some((item) => String(item.id) === value))
                field.onChange(value);
            }}
          />
        )}
      />
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <PeopleSelect
            id="people-status"
            label="Status"
            required
            value={field.value}
            onChange={field.onChange}
            disabled={disabled}
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        )}
      />
      {!lookups.allowed && (
        <p role="alert" className="text-sm md:col-span-2">
          Pilihan master memerlukan akses daftar People.
        </p>
      )}
      {lookups.allowed &&
        (
          [
            ["Job Title", lookups.titles],
            ["Outlet", lookups.outlets],
          ] as const
        ).map(([label, query]) =>
          query.error ? (
            <div key={label} role="alert" className="text-sm">
              Pilihan {label} gagal dimuat.{" "}
              <Button
                type="button"
                variant="outline"
                disabled={disabled || query.isFetching}
                onClick={() => {
                  void query.refetch();
                }}
              >
                Coba lagi
              </Button>
            </div>
          ) : !query.isPending && query.data?.data.length === 0 ? (
            <p key={label} className="text-sm">
              Tidak ada {label} aktif yang tersedia.
            </p>
          ) : null,
        )}
      {existing &&
        (!existing.job_title?.is_active ||
          existing.job_title.deleted_at ||
          !existing.outlet?.is_active ||
          existing.outlet.deleted_at) && (
          <p
            role="status"
            className="text-sm text-muted-foreground md:col-span-2"
          >
            Master tersimpan tidak aktif atau tidak tersedia. Nilai tersimpan
            tetap ditampilkan; People masih dapat dinonaktifkan.
          </p>
        )}
    </fieldset>
  );
}
