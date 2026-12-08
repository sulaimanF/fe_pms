import { ACCESS, assertAccess } from "@/lib/authorization";
import { captureSession, requestInSession } from "@/lib/session";
import { getSurveyModule, getSurveyModules, surveyModuleMatches } from "@/services/surveyModule.services";
import type { SurveyModuleRequest } from "@/types/surveyModule";

export const surveyModuleRoot = "/parameterPenilaian/surveys";
export const isSurveyModulePath = (path: string) => path === surveyModuleRoot || path.startsWith(surveyModuleRoot + "/");
export const surveyModuleMessage = (message: unknown, fallback: string) =>
  typeof message === "string" && message.trim() ? message.trim().slice(0, 500) : fallback;

export async function checkSurveyModuleResult(payload: Partial<SurveyModuleRequest>, id?: number) {
  const context = captureSession(), controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const rows = await requestInSession(context.id, () => {
      assertAccess(context.id, ACCESS.dashboard);
      return id === undefined
        ? getSurveyModules(controller.signal, payload.module_id).then((response) => response.data.filter((row) => row.code === payload.code))
        : getSurveyModule(id, controller.signal).then((response) => [response.data]);
    });
    if (rows.length !== 1) return "Hasil belum pasti. Belum ditemukan atau terdapat kandidat ambigu; request sebelumnya mungkin masih diproses. Tidak ada penyimpanan yang diulang.";
    return (surveyModuleMatches(rows[0], payload) ? "Field yang dapat dibaca sesuai snapshot. " : "Data terbaca belum sesuai snapshot. ") +
      "Kecocokan data tidak membuktikan identitas operasi sebelumnya. Hasil masih belum pasti; tidak ada penyimpanan yang diulang.";
  } finally { clearTimeout(timer); }
}
