import { ActionForm } from "@/components/forms/action-form";
import { Select } from "@/components/admin/inputs";
import { Field } from "@/components/ui/field";
import { DOCUMENT_TYPES } from "@/modules/documents/service";
import { uploadAction } from "@/app/[locale]/account/documents-actions";

/** Upload form used on the documents page and under each document request. Server-rendered labels are passed in. */
export function UploadForm({
  labels, errors, typeLabel, caseId, requestId, documentId, fixedType, defaultTitle,
}: {
  labels: { title: string; type: string; file: string; fileHint: string; submit: string; pending: string; done: string; choose: string };
  errors: Record<string, string>;
  typeLabel: (t: string) => string;
  caseId?: string; requestId?: string; documentId?: string; fixedType?: string; defaultTitle?: string;
}) {
  return (
    <ActionForm action={uploadAction} submit={labels.submit} pendingLabel={labels.pending} errors={errors} doneText={labels.done} reset className="grid gap-4 md:grid-cols-2">
      {caseId && <input type="hidden" name="caseId" value={caseId} />}
      {requestId && <input type="hidden" name="requestId" value={requestId} />}
      {documentId && <input type="hidden" name="documentId" value={documentId} />}
      <Field label={labels.title} name="title" required minLength={2} maxLength={200} defaultValue={defaultTitle} />
      {fixedType ? (
        <input type="hidden" name="documentType" value={fixedType} />
      ) : (
        <Select label={labels.type} name="documentType" required defaultValue="">
          <option value="">{labels.choose}</option>
          {DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
        </Select>
      )}
      <Field label={labels.file} hint={labels.fileHint} name="file" type="file" required accept="application/pdf,image/jpeg,image/png" className="md:col-span-full" />
    </ActionForm>
  );
}
