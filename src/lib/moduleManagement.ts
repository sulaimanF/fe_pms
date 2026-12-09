import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, requestInSession } from "@/lib/session";
import {
  getModuleDetail,
  getModuleList,
  moduleMatches,
} from "@/services/moduleManagement.services";
import type { ModuleResource } from "@/types/moduleManagement";

export const moduleRoots = {
  modules: "/parameterPenilaian/modules",
  templates: "/parameterPenilaian/templates",
} as const;
export const moduleLabels = {
  modules: "Module",
  templates: "Template Module",
} as const;
export const isModuleManagementPath = (path: string) =>
  Object.values(moduleRoots).some(
    (root) => path === root || path.startsWith(root + "/"),
  );
export const moduleMessage = (message: unknown, fallback: string) =>
  typeof message === "string" && message.trim()
    ? message.trim().slice(0, 500)
    : fallback;

export async function checkModuleResult(
  resource: ModuleResource,
  payload: object,
  id?: number,
) {
  const context = captureSession(),
    controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const rows = await requestInSession(context.id, () => {
      assertAccess(context.id, ACCESS.dashboard);
      return id === undefined
        ? getModuleList(resource, controller.signal).then((response) =>
            response.data.filter(
              (row) =>
                row.code === (payload as { code?: string }).code &&
                (resource !== "templates" ||
                  ("module_id" in row &&
                    row.module_id ===
                      (payload as { module_id?: number }).module_id)),
            ),
          )
        : getModuleDetail(resource, id, controller.signal).then((response) => [
            response.data,
          ]);
    });
    if (rows.length !== 1)
      return "Hasil belum pasti. Belum ditemukan atau kandidat ambigu; request sebelumnya mungkin masih diproses. Tidak ada penyimpanan yang diulang.";
    return (
      (moduleMatches(rows[0], payload)
        ? "Field yang dapat dibaca sesuai snapshot. "
        : "Data terbaca belum sesuai snapshot. ") +
      "Kecocokan data tidak membuktikan identitas operasi sebelumnya. Hasil masih belum pasti; tidak ada penyimpanan yang diulang."
    );
  } finally {
    clearTimeout(timer);
  }
}
