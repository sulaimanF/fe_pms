"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionQuery } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import { ACCESS, assertAccess } from "@/lib/authorization";
import type { AccessRequirement } from "@/lib/authorization";
import { assertSession, requestInSession } from "@/lib/session";
import { sessionQueryKey } from "@/lib/queryClient";
import { isValidEntityId } from "@/lib/managementApi";
import { createJobTitle, deactivateJobTitle, getJobTitle, getJobTitles, updateJobTitle } from "@/services/jobTitle.services";
import type { JobTitleRequest } from "@/types/jobTitle";

export function useJobTitles() {
  const session = useSessionQuery(), access = useAuthorization(ACCESS.jobTitleList);
  return useQuery({
    ...session, queryKey: sessionQueryKey(session.id, "job-titles", "list"),
    enabled: session.enabled && access.allowed,
    queryFn: ({ signal }) => requestInSession(session.id, () => {
      assertAccess(session.id, ACCESS.jobTitleList);
      return getJobTitles({}, signal);
    }),
  });
}
export function useJobTitle(id: number) {
  const session = useSessionQuery(), access = useAuthorization(ACCESS.jobTitleDetail);
  return useQuery({
    ...session, queryKey: sessionQueryKey(session.id, "job-titles", "detail", id),
    enabled: session.enabled && access.allowed && isValidEntityId(id),
    queryFn: ({ signal }) => requestInSession(session.id, () => {
      assertAccess(session.id, ACCESS.jobTitleDetail);
      return getJobTitle(id, signal);
    }),
  });
}
function useJobTitleMutation<I>(required: AccessRequirement, execute: (input: I) => ReturnType<typeof createJobTitle>) {
  const session = useSessionQuery(), client = useQueryClient(), busy = useRef(false);
  return useMutation({
    mutationKey: sessionQueryKey(session.id, "job-titles", "write"), meta: session.meta, retry: false, gcTime: 0,
    mutationFn: async (input: I) => {
      if (busy.current) throw new Error("Operasi sedang berlangsung.");
      busy.current = true;
      try {
        const response = await requestInSession(session.id, () => {
          assertAccess(session.id, required);
          return execute(input);
        });
        const affected = { queryKey: sessionQueryKey(session.id, "job-titles") };
        let synchronizationFailed = false;
        try {
          assertSession(session.id);
          await client.invalidateQueries({ ...affected, refetchType: "none" });
          assertSession(session.id);
          await client.refetchQueries({ ...affected, type: "active" }, { throwOnError: true });
        } catch {
          assertSession(session.id);
          synchronizationFailed = true;
        }
        return { response, synchronizationFailed };
      } finally { busy.current = false; }
    },
  });
}
export const useCreateJobTitle = () => useJobTitleMutation(ACCESS.jobTitleCreate, createJobTitle);
export const useUpdateJobTitle = (id: number) => useJobTitleMutation(
  ACCESS.jobTitleUpdate, (payload: Partial<JobTitleRequest>) => updateJobTitle(id, payload),
);
export const useDeactivateJobTitle = () => useJobTitleMutation(ACCESS.jobTitleDeactivate, deactivateJobTitle);
