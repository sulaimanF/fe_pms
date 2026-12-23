"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { usePeopleAccess, useUpdatePeople } from "@/hooks/usePeople";
import { ACCESS } from "@/lib/authorization";
import { captureSession, isCurrentSession } from "@/lib/session";
import {
  assertPeopleAccess,
  peopleMessage,
  peopleRequestErrors,
} from "@/lib/people";
import { PeopleWriteUncertainError } from "@/services/people.services";
import type { People, PeopleAttempt } from "@/types/people";

export default function PeopleStatusDialog({
  person,
  onClose,
  onUncertain,
}: {
  person: People;
  onClose: () => void;
  onUncertain: (attempt: PeopleAttempt) => void;
}) {
  const mutation = useUpdatePeople(person.id),
    access = usePeopleAccess(ACCESS.peopleUpdate);
  const [error, setError] = useState("");
  const running = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const submit = async () => {
    if (running.current || mutation.isPending) return;
    running.current = true;
    const context = captureSession(),
      payload = { is_active: !person.is_active };
    try {
      assertPeopleAccess(context.id, ACCESS.peopleUpdate);
      setError("");
      const result = await mutation.mutateAsync(payload);
      if (!mounted.current || !isCurrentSession(context)) return;
      const message = peopleMessage(
        result.response.message,
        "Status People berhasil diperbarui.",
      );
      if (result.synchronizationFailed)
        toast.warning(
          message + " Perubahan tersimpan, tetapi sinkronisasi tampilan gagal.",
        );
      else toast.success(message);
      onClose();
    } catch (failure: unknown) {
      if (!mounted.current || !isCurrentSession(context)) return;
      if (failure instanceof PeopleWriteUncertainError) {
        onUncertain({
          operation: "update",
          id: person.id,
          payload,
          message: failure.message,
        });
        onClose();
      } else setError(peopleRequestErrors(failure).root);
    } finally {
      running.current = false;
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !running.current && !mutation.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {person.is_active ? "Nonaktifkan" : "Aktifkan"} People?
          </DialogTitle>
          <DialogDescription>
            {'Apakah Anda yakin ingin mengubah status People "' +
              person.name +
              '"?'}
          </DialogDescription>
          {person.is_active && (
            <p className="text-sm text-muted-foreground">
              People yang dinonaktifkan tidak tersedia untuk penilaian baru.
              Histori tetap dipertahankan.
            </p>
          )}
        </DialogHeader>
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            Tidak
          </Button>
          <Button
            className="bg-blue-600 hover:bg-blue-700"
            disabled={!access.allowed || mutation.isPending}
            onClick={() => {
              void submit();
            }}
          >
            {mutation.isPending
              ? "Memproses..."
              : person.is_active
                ? "Nonaktifkan"
                : "Aktifkan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
