"use client"

import { Fragment } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  useParameterDetail,
  useParameterList,
  useSurveyContexts,
} from "@/hooks/useParameterPenilaian"
import { useSessionQuery } from "@/hooks/useAuth"
import { ParameterReadBoundary } from "./ParameterFeedback"
import {
  useParameterContext,
  ParameterContextSelectors,
} from "./ParameterNavigation"
import ParameterCollection, {
  ParameterAttributes,
} from "./ParameterCollection"
import {
  parameterId,
  parameterLink,
  parameterRoot,
} from "@/lib/parameterPenilaian"
import type {
  ParameterEntities,
  ParameterResource,
} from "@/types/parameterPenilaian"
import CreateSectionForm from "./CreateSectionForm"
import UpdateSectionForm from "./UpdateSectionForm"
import CreateConfigurationForm from "./CreateConfigurationForm"
import UpdateConfigurationForm from "./UpdateConfigurationForm"
import CreateQuestionForm from "./CreateQuestionForm"
import UpdateQuestionForm from "./UpdateQuestionForm"
import CreateOptionForm from "./CreateOptionForm"
import UpdateOptionForm from "./UpdateOptionForm"
import CreateMethodForm from "./CreateMethodForm"
import UpdateMethodForm from "./UpdateMethodForm"
import CreateRangeForm from "./CreateRangeForm"
import UpdateRangeForm from "./UpdateRangeForm"

/**
 * Pembungkus data untuk halaman detail/update dan create yang membutuhkan induk.
 * Memvalidasi ID, menangani loading/error/retry, serta memisahkan konten per sesi dan entity.
 * Bukan halaman dengan route tersendiri.
 */
function EntityReader<K extends ParameterResource>({
  resource,
  id,
  children,
}: {
  resource: K;
  id: number;
  children: (row: ParameterEntities[K]) => React.ReactNode;
}) {
  const query = useParameterDetail(resource, id),
    session = useSessionQuery();
  if (!Number.isSafeInteger(id) || id <= 0)
    return <p role="alert">ID tidak valid.</p>;
  return (
    <ParameterReadBoundary
      data={query.data}
      error={query.error}
      fetching={query.isFetching}
      retry={() => {
        void query.refetch();
      }}
    >
      {query.data?.data.id === id && (
        <Fragment key={session.id + ":" + resource + ":" + id}>
          {children(query.data.data)}
        </Fragment>
      )}
    </ParameterReadBoundary>
  );
}

/** Tombol Kembali ke URL yang diberikan halaman pemanggil; bukan halaman tersendiri. */
function Back({ href }: { href: string }) {
  return (
    <Button asChild variant="outline">
      <Link href={href}>Kembali</Link>
    </Button>
  );
}

/**
 * Halaman daftar Section Parameter: /parameterPenilaian.
 * Menampilkan section berdasarkan Survey Module dan konteks periode yang dipilih.
 * Tabel dan aksi daftar dikelola oleh ParameterCollection.
 */
export function SectionsPage() {
  const { surveyId, periodId } = useParameterContext();
  return (
    <ParameterContextSelectors>
      {Number.isSafeInteger(surveyId) ? (
        <ParameterCollection
          key={"sections:" + surveyId + ":" + (Number.isSafeInteger(periodId) ? periodId : "all")}
          resource="sections"
          filters={{
            survey_module_id: surveyId,
            assessment_period_id: Number.isSafeInteger(periodId) ? periodId : undefined,
          }}
          surveyId={surveyId}
          periodId={periodId}
          createPath={parameterRoot + "/sections/create"}
        />
      ) : (
        <p>Pilih Survey Module untuk melihat section parameter.</p>
      )}
    </ParameterContextSelectors>
  );
}

/**
 * Halaman daftar Metode Scoring: /parameterPenilaian/scoring.
 * Daftar difilter berdasarkan Survey Module; konteks periode diteruskan untuk navigasi.
 */
export function MethodsPage() {
  const { surveyId, periodId } = useParameterContext();
  return (
    <ParameterContextSelectors>
      {Number.isSafeInteger(surveyId) ? (
        <ParameterCollection
          key={"methods:" + surveyId}
          resource="methods"
          filters={{ survey_module_id: surveyId }}
          surveyId={surveyId}
          periodId={periodId}
          createPath={parameterRoot + "/scoring/create"}
        />
      ) : (
        <p>Pilih Survey Module untuk melihat metode scoring.</p>
      )}
    </ParameterContextSelectors>
  );
}

/**
 * Halaman create Section Parameter: /parameterPenilaian/sections/create.
 * Memuat pilihan Survey Module sebelum menampilkan CreateSectionForm.
 */
export function SectionCreatePage() {
  const surveys = useSurveyContexts(),
    { surveyId, periodId } = useParameterContext();
  return (
    <ParameterReadBoundary
      data={surveys.data}
      error={surveys.error}
      fetching={surveys.isFetching}
      retry={() => {
        void surveys.refetch();
      }}
    >
      {surveys.data && (
        <CreateSectionForm
          surveys={surveys.data.data}
          initialSurveyId={surveyId}
          periodId={periodId}
        />
      )}
    </ParameterReadBoundary>
  );
}

/**
 * Halaman update Section Parameter: /parameterPenilaian/sections/[id]/update.
 * Memuat section berdasarkan ID URL untuk menginisialisasi UpdateSectionForm.
 */
export function SectionUpdatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="sections" id={id}>
      {(section) => <UpdateSectionForm section={section} periodId={periodId} />}
    </EntityReader>
  );
}

/**
 * Halaman detail Section Parameter: /parameterPenilaian/sections/[id].
 * Menampilkan atribut section, konfigurasi aktif sesuai konteks periode, dan pertanyaan terkait.
 */
export function SectionDetailPage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="sections" id={id}>
      {(section) => (
        <div className="space-y-6">
          <Back
            href={parameterLink(
              parameterRoot,
              section.survey_module_id,
              periodId,
            )}
          />
          <h1 className="text-2xl font-bold">{section.name}</h1>
          <p>
            Survey Module:{" "}
            {section.survey_module?.title ?? section.survey_module_id}. Konteks
            periode: {Number.isSafeInteger(periodId) ? periodId : "semua"}.
            {Number.isSafeInteger(periodId)
              ? "Hanya konfigurasi aktif pada periode terpilih yang ditampilkan."
              : " Konfigurasi aktif ditampilkan untuk seluruh periode."}
          </p>
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link
              href={parameterLink(
                parameterRoot + "/sections/" + id + "/update",
                section.survey_module_id,
                periodId,
              )}
            >
              Edit Section
            </Link>
          </Button>
          <ParameterAttributes
            row={section}
            hiddenFields={["survey_module"]}
            labels={{ survey_module_id: "Survey Module", name: "Nama Section" }}
            displayValues={{
              survey_module_id: section.survey_module?.title ?? "Judul Survey Module tidak tersedia",
            }}
          />
          <ParameterCollection
            key={"configurations:" + id + ":" + (Number.isSafeInteger(periodId) ? periodId : "all")}
            resource="configurations"
            filters={{
              parentId: id,
              assessment_period_id: Number.isSafeInteger(periodId) ? periodId : undefined,
              is_active: true,
            }}
            surveyId={section.survey_module_id}
            periodId={periodId}
            createPath={
              parameterRoot + "/sections/" + id + "/configurations/create"
            }
            description="Bobot section 0–100. Total 100% dan penguncian closed belum diwajibkan backend."
          />
          <ParameterCollection
            resource="questions"
            filters={{
              survey_module_id: section.survey_module_id,
              parameter_section_id: id,
            }}
            surveyId={section.survey_module_id}
            periodId={periodId}
            createPath={parameterRoot + "/sections/" + id + "/questions/create"}
            description="Pertanyaan disimpan terpisah dari opsi. Gunakan detail pertanyaan untuk mengelola opsi."
          />
        </div>
      )}
    </EntityReader>
  );
}

/**
 * Halaman create konfigurasi section: /parameterPenilaian/sections/[id]/configurations/create.
 * ID URL adalah ID section induk; pilihan periode dimuat untuk CreateConfigurationForm.
 */
export function ConfigurationCreatePage() {
  const id = parameterId(useParams().id),
    periods = useParameterList("periods"),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="sections" id={id}>
      {(section) => (
        <ParameterReadBoundary
          data={periods.data}
          error={periods.error}
          fetching={periods.isFetching}
          retry={() => {
            void periods.refetch();
          }}
        >
          {periods.data && (
            <CreateConfigurationForm
              section={section}
              periods={periods.data.data}
              initialPeriodId={periodId}
            />
          )}
        </ParameterReadBoundary>
      )}
    </EntityReader>
  );
}

/**
 * Halaman update konfigurasi section: /parameterPenilaian/configurations/[id]/update.
 * ID URL adalah ID konfigurasi; menampilkan konteks periode dan UpdateConfigurationForm.
 */
export function ConfigurationUpdatePage() {
  const id = parameterId(useParams().id),
    periods = useParameterList("periods");
  return (
    <EntityReader resource="configurations" id={id}>
      {(configuration) => (
        <ParameterReadBoundary
          data={periods.data}
          error={periods.error}
          fetching={periods.isFetching}
          retry={() => {
            void periods.refetch();
          }}
        >
          {periods.data && (
            <>
              <p className="mb-4">
                Periode:{" "}
                {configuration.assessment_period
                  ? configuration.assessment_period.year +
                    " Q" +
                    configuration.assessment_period.quarter +
                    " (" +
                    configuration.assessment_period.status +
                    ")"
                  : configuration.assessment_period_id}
                .
              </p>
              <UpdateConfigurationForm
                configuration={configuration}
                periods={periods.data.data}
              />
            </>
          )}
        </ParameterReadBoundary>
      )}
    </EntityReader>
  );
}

/**
 * Halaman create pertanyaan: /parameterPenilaian/sections/[id]/questions/create.
 * ID URL adalah ID section induk yang diteruskan ke CreateQuestionForm.
 */
export function QuestionCreatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="sections" id={id}>
      {(section) => (
        <CreateQuestionForm section={section} periodId={periodId} />
      )}
    </EntityReader>
  );
}

/**
 * Halaman update pertanyaan: /parameterPenilaian/questions/[id]/update.
 * Memuat pertanyaan berdasarkan ID; form hanya ditampilkan jika pertanyaan memiliki section.
 */
export function QuestionUpdatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="questions" id={id}>
      {(question) =>
        question.parameter_section_id ? (
          <UpdateQuestionForm question={question} periodId={periodId} />
        ) : (
          <p role="alert">
            Pertanyaan ini tidak memiliki section. Assignment ke section perlu
            ditentukan melalui workflow yang sesuai.
          </p>
        )
      }
    </EntityReader>
  );
}

/**
 * Halaman detail pertanyaan: /parameterPenilaian/questions/[id].
 * Menampilkan atribut pertanyaan, tautan edit, dan tabel opsi milik pertanyaan tersebut.
 */
export function QuestionDetailPage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="questions" id={id}>
      {(question) => (
        <div className="space-y-6">
          <Back
            href={parameterLink(
              question.parameter_section_id
                ? parameterRoot + "/sections/" + question.parameter_section_id
                : parameterRoot,
              question.survey_module_id,
              periodId,
            )}
          />
          <h1 className="text-2xl font-bold">{question.code}</h1>
          <ParameterAttributes row={question} />
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link
              href={parameterLink(
                parameterRoot + "/questions/" + id + "/update",
                question.survey_module_id,
                periodId,
              )}
            >
              Edit Pertanyaan
            </Link>
          </Button>
          <p>
            Opsi relevan untuk pilihan, matrix, serta pemetaan skor
            rating/scale. Pertanyaan sudah tersimpan; kegagalan operasi opsi
            tidak memerlukan pembuatan ulang pertanyaan.
          </p>
          <ParameterCollection
            resource="options"
            filters={{ parentId: id }}
            surveyId={question.survey_module_id}
            periodId={periodId}
            createPath={parameterRoot + "/questions/" + id + "/options/create"}
          />
        </div>
      )}
    </EntityReader>
  );
}

/**
 * Halaman create opsi: /parameterPenilaian/questions/[id]/options/create.
 * ID URL adalah ID pertanyaan induk yang diteruskan ke CreateOptionForm.
 */
export function OptionCreatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="questions" id={id}>
      {(question) => (
        <CreateOptionForm question={question} periodId={periodId} />
      )}
    </EntityReader>
  );
}

/**
 * Halaman update opsi: /parameterPenilaian/options/[id]/update.
 * Memuat opsi berdasarkan ID, lalu pertanyaan induknya untuk UpdateOptionForm.
 */
export function OptionUpdatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="options" id={id}>
      {(option) => (
        <EntityReader resource="questions" id={option.question_id}>
          {(question) => (
            <UpdateOptionForm
              option={option}
              question={question}
              periodId={periodId}
            />
          )}
        </EntityReader>
      )}
    </EntityReader>
  );
}

/**
 * Halaman create Metode Scoring: /parameterPenilaian/scoring/create.
 * Memuat pilihan Survey Module sebelum menampilkan CreateMethodForm.
 */
export function MethodCreatePage() {
  const surveys = useSurveyContexts(),
    { surveyId, periodId } = useParameterContext();
  return (
    <ParameterReadBoundary
      data={surveys.data}
      error={surveys.error}
      fetching={surveys.isFetching}
      retry={() => {
        void surveys.refetch();
      }}
    >
      {surveys.data && (
        <CreateMethodForm
          surveys={surveys.data.data}
          initialSurveyId={surveyId}
          periodId={periodId}
        />
      )}
    </ParameterReadBoundary>
  );
}

/**
 * Halaman update Metode Scoring: /parameterPenilaian/scoring/[id]/update.
 * Memuat metode berdasarkan ID URL sebelum menampilkan UpdateMethodForm.
 */
export function MethodUpdatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="methods" id={id}>
      {(method) => <UpdateMethodForm method={method} periodId={periodId} />}
    </EntityReader>
  );
}

/**
 * Halaman detail Metode Scoring: /parameterPenilaian/scoring/[id].
 * Menampilkan atribut metode, keterbatasan formula jika relevan, serta tabel rentang scoring.
 */
export function MethodDetailPage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="methods" id={id}>
      {(method) => (
        <div className="space-y-6">
          <Back
            href={parameterLink(
              parameterRoot + "/scoring",
              method.survey_module_id,
              periodId,
            )}
          />
          <h1 className="text-2xl font-bold">{method.name}</h1>
          {method.method_type === "formula" && (
            <p role="alert">
              Data ini memakai formula, tetapi engine belum mengevaluasinya dan
              masih fallback ke sum. Metode tidak diubah otomatis.
            </p>
          )}
          <ParameterAttributes
            row={method}
            hiddenFields={["survey_module", "sort_order", "is_default"]}
            labels={{ survey_module_id: "Survey Module" }}
            displayValues={{
              survey_module_id: method.survey_module?.title ?? "Judul Survey Module tidak tersedia",
            }}
          />
          <Button asChild className="bg-blue-600 hover:bg-blue-700">
            <Link
              href={parameterLink(
                parameterRoot + "/scoring/" + id + "/update",
                method.survey_module_id,
                periodId,
              )}
            >
              Edit Metode
            </Link>
          </Button>
          <ParameterCollection
            resource="ranges"
            filters={{ parentId: id }}
            surveyId={method.survey_module_id}
            periodId={periodId}
            createPath={parameterRoot + "/scoring/" + id + "/ranges/create"}
          />
        </div>
      )}
    </EntityReader>
  );
}

/**
 * Halaman create rentang scoring: /parameterPenilaian/scoring/[id]/ranges/create.
 * ID URL adalah ID metode scoring induk yang diteruskan ke CreateRangeForm.
 */
export function RangeCreatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="methods" id={id}>
      {(method) => <CreateRangeForm method={method} periodId={periodId} />}
    </EntityReader>
  );
}

/**
 * Halaman update rentang scoring: /parameterPenilaian/ranges/[id]/update.
 * Memuat rentang berdasarkan ID, lalu metode scoring induknya untuk UpdateRangeForm.
 */
export function RangeUpdatePage() {
  const id = parameterId(useParams().id),
    { periodId } = useParameterContext();
  return (
    <EntityReader resource="ranges" id={id}>
      {(range) => (
        <EntityReader resource="methods" id={range.scoring_method_id}>
          {(method) => (
            <UpdateRangeForm
              range={range}
              method={method}
              periodId={periodId}
            />
          )}
        </EntityReader>
      )}
    </EntityReader>
  );
}
