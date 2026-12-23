import axios from "axios";
import { store } from "@/store/store";
import {
  ACCESS,
  AccessDeniedError,
  assertAccess,
  canAccess,
} from "@/lib/authorization";
import type { AccessRequirement } from "@/lib/authorization";
import { captureSession, requestInSession } from "@/lib/session";
import { collectPages } from "@/lib/managementApi";
import { readRequestFailure } from "@/lib/managementForm";
import {
  getPeople,
  getPeopleById,
  peopleMatches,
} from "@/services/people.services";
import type { AuthRole } from "@/types/auth";
import type {
  People,
  PeopleAttempt,
  PeopleKanwil,
} from "@/types/people";

export const peopleRoot = "/peopleManagement";
const managementPermissions: AccessRequirement = [
  ...ACCESS.peopleCreate,
  ...ACCESS.peopleUpdate,
  ...ACCESS.peopleDelete,
];
function expiry(role: AuthRole) {
  if (
    !role ||
    typeof role !== "object" ||
    role.is_active !== true ||
    role.pivot?.is_active !== true
  )
    return -Infinity;
  const raw = role.pivot.expires_at;
  if (raw === null) return Infinity;
  if (typeof raw !== "string") return -Infinity;
  const time = Date.parse(
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
      ? raw.replace(" ", "T") + "+07:00"
      : raw,
  );
  return Number.isFinite(time) ? time : -Infinity;
}
function allowedRole(role: AuthRole, manage: boolean, now: number) {
  if (expiry(role) <= now) return false;
  if (["super-admin", "cxd"].includes(role.code ?? ""))
    return role.pivot?.scope_type === null && role.pivot.scope_id === null;
  return !manage && ["sas", "spv"].includes(role.code ?? "");
}
export function hasPeopleRole(required: AccessRequirement, now = Date.now()) {
  const user = store.getState().auth.user;
  const manage = required.some((code) => managementPermissions.includes(code));
  return (
    user?.is_active === true &&
    !user.blocked_at &&
    Array.isArray(user.roles) &&
    user.roles.some((role) => allowedRole(role, manage, now))
  );
}
export function canPeople(required: AccessRequirement, now = Date.now()) {
  return canAccess(required) && hasPeopleRole(required, now);
}
export function nextPeopleRoleExpiry(now = Date.now()) {
  const source = store.getState().auth.user?.roles;
  const roles = Array.isArray(source) ? source : [];
  const values = roles
    .filter((role) => allowedRole(role, false, now))
    .map(expiry)
    .filter(Number.isFinite);
  return values.length ? Math.min(...values) : Infinity;
}
export function assertPeopleAccess(sessionId: number, required: AccessRequirement) {
  assertAccess(sessionId, required);
  if (!hasPeopleRole(required)) throw new AccessDeniedError();
}
export function peopleRegion(person: People, regions: readonly PeopleKanwil[]) {
  const unit = person.outlet?.organization_unit;
  if (unit?.unit_type === "wilayah") return unit.name;
  return regions.find((region) => region.id === unit?.parent_id)?.name ?? "—";
}
export const peopleMessage = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, 500)
    : fallback;
export function peopleRequestErrors(error: unknown): Record<string, string> {
  const failure = readRequestFailure(error);
  const body: unknown = axios.isAxiosError(error)
    ? error.response?.data
    : undefined;
  const message =
    body && typeof body === "object" && "message" in body
      ? body.message
      : undefined;
  return {
    ...failure.fields,
    root:
      failure.status === 401
        ? "Sesi tidak berlaku."
        : failure.status === 403
          ? "Akses ditolak. Isian tetap dipertahankan."
          : peopleMessage(
              message,
              "Operasi belum dapat diselesaikan. Isian tetap dipertahankan.",
            ),
  };
}
export const peopleReadRejected = (error: unknown) =>
  error instanceof AccessDeniedError ||
  (axios.isAxiosError(error) &&
    error.response !== undefined &&
    error.response.status >= 400 &&
    error.response.status < 500);
export async function checkPeopleResult(attempt: PeopleAttempt) {
  const context = captureSession(),
    controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    if (attempt.id !== undefined) {
      const person = await requestInSession(context.id, async () => {
        assertPeopleAccess(context.id, ACCESS.peopleDetail);
        try {
          return (await getPeopleById(attempt.id!, controller.signal)).data;
        } catch (error: unknown) {
          if (
            attempt.operation === "delete" &&
            axios.isAxiosError(error) &&
            error.response?.status === 404
          ) {
            assertPeopleAccess(context.id, ACCESS.peopleDetail);
            return null;
          }
          throw error;
        }
      });
      if (attempt.operation === "delete")
        return person
          ? "People masih tersedia. Hasil penghapusan belum pasti; tindakan tidak diulang."
          : "People tidak tersedia (404). Respons penghapusan sebelumnya belum terkonfirmasi; tindakan tidak diulang.";
      return person && peopleMatches(person, attempt.payload)
        ? "Data terkini sesuai snapshot percobaan. Respons operasi sebelumnya belum terkonfirmasi; penyimpanan tidak diulang."
        : "Data terkini belum sesuai snapshot. Hasil penyimpanan masih belum pasti.";
    }
    const response = await requestInSession(context.id, () => {
      assertPeopleAccess(context.id, ACCESS.peopleList);
      return collectPages((page) =>
        getPeople(
          {
            page,
            perPage: 100,
            search: attempt.payload.nip ?? attempt.payload.name,
          },
          controller.signal,
        ),
      );
    });
    const matches = response.data.filter((person) =>
      attempt.payload.nip
        ? person.nip === attempt.payload.nip
        : person.name === attempt.payload.name,
    );
    return matches.length
      ? "Ditemukan data dengan nama/NIP yang sama. Kecocokan ini belum membuktikan asal percobaan; hasil create masih belum pasti. Jangan membuat People kedua."
      : "Data belum ditemukan. Ini bukan bukti request gagal atau sudah selesai; hasil create masih belum pasti.";
  } finally {
    clearTimeout(timer);
  }
}
