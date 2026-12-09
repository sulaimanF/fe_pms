"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useSessionQuery } from "./useAuth";
import { useAuthorization } from "./useAuthorization";
import { sessionQueryKey } from "@/lib/queryClient";
import { assertSession, requestInSession } from "@/lib/session";
import { ACCESS, assertAccess, canAccess } from "@/lib/authorization";
import { canManageParameters } from "@/lib/parameterAuthorization";
import { isValidEntityId } from "@/lib/managementApi";
import {
  getModuleList,
  getModuleDetail,
  createModule,
  updateModule,
  createTemplateModule,
  updateTemplateModule,
  deleteModuleEntity,
} from "@/services/moduleManagement.services";
import type {
  ModuleResource,
  ModuleRequest,
  TemplateModuleRequest,
} from "@/types/moduleManagement";

// BE Module/Template Module routes require an authenticated active user, with no separate permission code.
export function useModuleList<R extends ModuleResource>(resource: R) {
  const session = useSessionQuery(),
    access = useAuthorization();
  return useQuery({
    ...session,
    queryKey: sessionQueryKey(session.id, "module-management", resource),
    enabled: session.enabled && access.allowed,
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertAccess(session.id, ACCESS.dashboard);
        return getModuleList(resource, signal);
      }),
  });
}
export function useModuleDetail<R extends ModuleResource>(
  resource: R,
  id: number,
) {
  const session = useSessionQuery(),
    access = useAuthorization();
  return useQuery({
    ...session,
    queryKey: sessionQueryKey(
      session.id,
      "module-management-detail",
      resource,
      id,
    ),
    enabled: session.enabled && access.allowed && isValidEntityId(id),
    queryFn: ({ signal }) =>
      requestInSession(session.id, () => {
        assertAccess(session.id, ACCESS.dashboard);
        return getModuleDetail(resource, id, signal);
      }),
  });
}
export async function synchronizeModuleManagement(
  client: QueryClient,
  sessionId: number,
  resource: ModuleResource,
  id: number,
  deleted = false,
) {
  assertAccess(sessionId, ACCESS.dashboard);
  const related = {
    predicate: (query: {
      queryKey: readonly unknown[];
      meta?: Record<string, unknown>;
    }) => {
      const key = query.queryKey;
      return (
        query.meta?.scope !== "global" &&
        key[0] === "session" &&
        key[1] === sessionId &&
        ([
          "module-management",
          "module-management-detail",
          "survey-module-lookups",
          "survey-modules",
          "survey-module",
        ].includes(String(key[2])) ||
          (key[2] === "parameters" && key[3] === "survey-contexts"))
      );
    },
  };
  await client.cancelQueries(related);
  assertSession(sessionId);
  if (deleted)
    client.removeQueries({
      queryKey: sessionQueryKey(
        sessionId,
        "module-management-detail",
        resource,
        id,
      ),
      exact: true,
    });
  await client.invalidateQueries({ ...related, refetchType: "none" });
  assertSession(sessionId);
  await client.refetchQueries(
    {
      type: "active",
      predicate: (query) =>
        related.predicate(query) &&
        (query.queryKey[2] === "parameters"
          ? canManageParameters()
          : canAccess(ACCESS.dashboard)) &&
        !(
          deleted &&
          query.queryKey[2] === "module-management-detail" &&
          query.queryKey[3] === resource &&
          query.queryKey[4] === id
        ),
    },
    { throwOnError: true },
  );
}
function useModuleMutation<
  I,
  T extends { data: { id: number } | null; message: string },
>(
  resource: ModuleResource,
  execute: (input: I) => Promise<T>,
  entityId?: number,
) {
  const session = useSessionQuery(),
    client = useQueryClient(),
    busy = useRef(false);
  return useMutation({
    mutationKey: sessionQueryKey(
      session.id,
      "module-management-write",
      resource,
    ),
    meta: session.meta,
    retry: false,
    gcTime: 0,
    mutationFn: async (input: I) => {
      if (busy.current) throw new Error("Operasi sedang berlangsung.");
      busy.current = true;
      try {
        const response = await requestInSession(session.id, () => {
          assertAccess(session.id, ACCESS.dashboard);
          return execute(input);
        });
        const id = response.data?.id ?? entityId;
        if (!isValidEntityId(id))
          throw new Error("ID penyimpanan belum tersedia.");
        let synchronizationFailed = false;
        try {
          await synchronizeModuleManagement(
            client,
            session.id,
            resource,
            id,
            response.data === null,
          );
        } catch {
          synchronizationFailed = true;
        }
        assertSession(session.id);
        return { response, synchronizationFailed };
      } finally {
        busy.current = false;
      }
    },
  });
}
export const useCreateModule = () => useModuleMutation("modules", createModule);
export const useUpdateModule = (id: number) =>
  useModuleMutation("modules", (payload: Partial<ModuleRequest>) => {
    if (!Object.keys(payload).length)
      throw new Error("Tidak ada perubahan untuk disimpan.");
    return updateModule(id, payload);
  });
export const useCreateTemplateModule = () =>
  useModuleMutation("templates", createTemplateModule);
export const useUpdateTemplateModule = (id: number) =>
  useModuleMutation("templates", (payload: Partial<TemplateModuleRequest>) => {
    if (!Object.keys(payload).length)
      throw new Error("Tidak ada perubahan untuk disimpan.");
    return updateTemplateModule(id, payload);
  });
export const useDeleteModuleEntity = (resource: ModuleResource, id: number) =>
  useModuleMutation(resource, () => deleteModuleEntity(resource, id), id);
