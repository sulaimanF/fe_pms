"use client";

import { useRef } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useSessionQuery } from "./useAuth";
import { useAuthorization } from "./useAuthorization";
import { sessionQueryKey } from "@/lib/queryClient";
import { assertSession, requestInSession } from "@/lib/session";
import { ACCESS, assertAccess, canAccess } from "@/lib/authorization";
import { canManageParameters } from "@/lib/parameterAuthorization";
import { isValidEntityId } from "@/lib/managementApi";
import { getSurveyModules, getSurveyModule, getSurveyModulesModules, getSurveyModulesTemplates, createSurveyModule, updateSurveyModule, deleteSurveyModule } from "@/services/surveyModule.services";
import type { SurveyModuleRequest } from "@/types/surveyModule";

// These routes currently require a valid active session, with no separate permission code.
export function useSurveyModules() {
  const session = useSessionQuery(), access = useAuthorization();
  return useQuery({ ...session, queryKey: sessionQueryKey(session.id, "survey-modules"), enabled: session.enabled && access.allowed,
    queryFn: ({ signal }) => requestInSession(session.id, () => { assertAccess(session.id, ACCESS.dashboard); return getSurveyModules(signal); }),
  });
}
export function useSurveyModule(id: number) {
  const session = useSessionQuery(), access = useAuthorization();
  return useQuery({ ...session, queryKey: sessionQueryKey(session.id, "survey-module", id), enabled: session.enabled && access.allowed && isValidEntityId(id),
    queryFn: ({ signal }) => requestInSession(session.id, () => { assertAccess(session.id, ACCESS.dashboard); return getSurveyModule(id, signal); }),
  });
}
export function useSurveyModuleLookups() {
  const session = useSessionQuery(), access = useAuthorization();
  const modules = useQuery({ ...session, queryKey: sessionQueryKey(session.id, "survey-module-lookups", "modules"), enabled: session.enabled && access.allowed,
    queryFn: ({ signal }) => requestInSession(session.id, () => { assertAccess(session.id, ACCESS.dashboard); return getSurveyModulesModules(signal); }),
  });
  const templates = useQuery({ ...session, queryKey: sessionQueryKey(session.id, "survey-module-lookups", "templates"), enabled: session.enabled && access.allowed,
    queryFn: ({ signal }) => requestInSession(session.id, () => { assertAccess(session.id, ACCESS.dashboard); return getSurveyModulesTemplates(signal); }),
  });
  return { modules, templates };
}

export async function synchronizeSurveyModules(client: QueryClient, sessionId: number, id: number, deleted = false) {
  assertAccess(sessionId, ACCESS.dashboard);
  const related = { predicate: (query: { queryKey: readonly unknown[]; meta?: Record<string, unknown> }) => {
    const key = query.queryKey;
    return query.meta?.scope !== "global" && key[0] === "session" && key[1] === sessionId &&
      (key[2] === "survey-modules" || key[2] === "module-management-detail" || (key[2] === "survey-module" && key[3] === id) ||
        (key[2] === "parameters" && ["survey-contexts", "sections", "questions", "methods"].includes(String(key[3]))));
  } };
  await client.cancelQueries(related);
  assertSession(sessionId);
  if (deleted) client.removeQueries({ queryKey: sessionQueryKey(sessionId, "survey-module", id), exact: true });
  await client.invalidateQueries({ ...related, refetchType: "none" });
  assertSession(sessionId);
  await client.refetchQueries({ type: "active", predicate: (query) => related.predicate(query) &&
    (query.queryKey[2] === "parameters" ? canManageParameters() : canAccess(ACCESS.dashboard)) &&
    !(deleted && query.queryKey[2] === "survey-module"),
  }, { throwOnError: true });
}

function useSurveyModuleMutation<I, T extends { data: { id: number } | null; message: string }>(execute: (input: I) => Promise<T>, entityId?: number) {
  const session = useSessionQuery(), client = useQueryClient(), busy = useRef(false);
  return useMutation({ mutationKey: sessionQueryKey(session.id, "survey-module-write"), meta: session.meta, retry: false, gcTime: 0,
    mutationFn: async (input: I) => {
      if (busy.current) throw new Error("Operasi sedang berlangsung.");
      busy.current = true;
      try {
        const response = await requestInSession(session.id, () => { assertAccess(session.id, ACCESS.dashboard); return execute(input); });
        const id = response.data?.id ?? entityId;
        if (!isValidEntityId(id)) throw new Error("ID penyimpanan belum tersedia.");
        let synchronizationFailed = false;
        try { await synchronizeSurveyModules(client, session.id, id, response.data === null); }
        catch { synchronizationFailed = true; }
        return { response, synchronizationFailed };
      } finally { busy.current = false; }
    },
  });
}
export const useCreateSurveyModule = () => useSurveyModuleMutation(createSurveyModule);
export const useUpdateSurveyModule = (id: number) => useSurveyModuleMutation((payload: Partial<SurveyModuleRequest>) => {
  if (!Object.keys(payload).length) throw new Error("Tidak ada perubahan untuk disimpan.");
  return updateSurveyModule(id, payload);
});
export const useDeleteSurveyModule = (id: number) => useSurveyModuleMutation(() => deleteSurveyModule(id), id);
