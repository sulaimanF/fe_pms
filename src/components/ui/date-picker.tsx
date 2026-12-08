"use client";

import { useState, type Ref } from "react";
import { format, isValid, parse } from "date-fns";
import { id as indonesia } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function DatePicker({
  id,
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  invalid = false,
  withTime = false,
  name,
  onBlur,
  triggerRef,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  withTime?: boolean;
  name?: string;
  onBlur?: () => void;
  triggerRef?: Ref<HTMLButtonElement>;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dateValue, timeValue = ""] = withTime ? value.split(/[ T]/) : [value];
  const separator = value.includes(" ") ? " " : "T";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
    ? parse(dateValue, "yyyy-MM-dd", new Date())
    : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;

  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={triggerRef}
          id={id}
          name={name}
          type="button"
          variant="outline"
          className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground")}
          disabled={disabled}
          aria-label={label}
          aria-required={required}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onBlur={onBlur}
        >
          <CalendarIcon aria-hidden="true" />
          {selected
            ? format(selected, "dd MMMM yyyy", { locale: indonesia }) + (withTime && timeValue ? " " + timeValue : "")
            : value || "Pilih tanggal"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start" aria-label={label}>
        <Calendar
          mode="single"
          locale={indonesia}
          selected={selected}
          defaultMonth={selected}
          autoFocus
          disabled={disabled}
          required={required}
          onSelect={(date: Date | undefined) => {
            if (disabled) return;
            onChange(date
              ? format(date, "yyyy-MM-dd") + (withTime ? separator + (timeValue || "00:00:00") : "")
              : "");
            if (!withTime) setOpen(false);
          }}
        />
        {withTime && (
          <div className="space-y-2 border-t p-3">
            <label htmlFor={id + "-time"} className="text-sm">Jam</label>
            <Input
              id={id + "-time"}
              aria-label={label + " - Jam"}
              type="time"
              step="1"
              disabled={disabled || !selected}
              value={timeValue}
              onBlur={onBlur}
              aria-invalid={invalid}
              onChange={(event) => {
                if (disabled || !selected) return;
                const time = event.target.value;
                onChange(dateValue + separator + (time.length === 5 ? time + ":00" : time));
              }}
            />
            <Button type="button" variant="outline" className="w-full" onClick={() => setOpen(false)}>
              Selesai
            </Button>
          </div>
        )}
        {!required && value && (
          <Button
            type="button"
            variant="ghost"
            className="m-2"
            disabled={disabled}
            onClick={() => {
              if (disabled) return;
              onChange("");
              setOpen(false);
            }}
          >
            Kosongkan tanggal
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
