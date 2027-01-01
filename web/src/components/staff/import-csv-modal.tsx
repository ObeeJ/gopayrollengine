"use client";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useImportEmployees } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import type { CSVRowError } from "@/lib/types";
import { useToasts } from "@/stores/toast";

const SAMPLE_CSV = `name,email,phone,account_number,bank_code,bvn,wage_type,salary_naira,hourly_rate_naira
Adaeze Okafor,adaeze@example.ng,+2348031234567,0123456789,058,22233344455,salaried,180000,
Musa Ibrahim,musa@example.ng,+2348059876543,0987654321,044,11122233344,hourly,,2500`;

export function ImportCsvModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<CSVRowError[]>([]);
  const importStaff = useImportEmployees();
  const toast = useToasts((s) => s.push);

  const nonEmptyLines = csv
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  const estimatedRows = Math.max(0, nonEmptyLines.length - 1);

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "haytcharr-staff-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setError(null);
    setRowErrors([]);
    const text = await file.text();
    setCsv(text);
  };

  const resetAndClose = () => {
    setError(null);
    setRowErrors([]);
    onClose();
  };

  const submit = () => {
    setError(null);
    setRowErrors([]);
    importStaff.mutate(csv, {
      onSuccess: (res) => {
        toast(`Imported ${res.imported} staff ${res.imported === 1 ? "member" : "members"}`);
        setCsv("");
        setFileName(null);
        resetAndClose();
      },
      onError: (err) => {
        if (err instanceof ApiError && err.status === 422 && err.body && typeof err.body === "object") {
          const rows = (err.body as { row_errors?: CSVRowError[] }).row_errors ?? [];
          setRowErrors(rows);
          setError("Please fix the highlighted rows below — nobody was imported yet, so you won't get duplicates.");
        } else {
          setError(err instanceof ApiError ? err.message : "We couldn't import that file. Please check the format and try again.");
        }
      },
    });
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Add many workers at once (from Excel)"
      description="Have your workers in Excel? Save the sheet as CSV (or download our sample sheet below) and upload up to 500 people at once. If any line has a mistake, we tell you the exact line before adding anyone."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-line bg-brand-soft/60 px-3.5 py-2.5 text-xs text-ink">
          <span className="flex items-center gap-2 font-medium">
            <FileSpreadsheet size={16} className="text-brand-dark" aria-hidden="true" />
            Need the exact columns? Start with our 2-row sample sheet.
          </span>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-brand-dark underline hover:text-dark"
          >
            <Download size={14} aria-hidden="true" />
            Download sample CSV
          </button>
        </div>

        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-line bg-surface px-4 py-5 text-sm hover:bg-brand-soft/40"
          >
            <Upload size={18} className="text-brand" aria-hidden="true" />
            <span className="font-semibold text-dark">{fileName ?? "Choose a .csv file from your computer"}</span>
            <span className="text-xs text-muted">Or paste CSV rows directly into the box below</span>
          </button>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="csv-paste-box" className="font-semibold text-body">
              CSV content
            </label>
            <span className="font-mono text-muted">
              {estimatedRows > 0 ? `${estimatedRows} staff row${estimatedRows === 1 ? "" : "s"} detected` : "0 rows"}
            </span>
          </div>
          <textarea
            id="csv-paste-box"
            rows={5}
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setError(null);
              setRowErrors([]);
            }}
            placeholder={SAMPLE_CSV}
            className="w-full rounded-lg border border-line bg-white p-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <FieldError message={error ?? undefined} />

        {rowErrors.length > 0 && (
          <div className="max-h-40 overflow-y-auto rounded-lg border border-danger/30 bg-danger-soft/60 p-3 text-xs">
            <p className="mb-1.5 font-semibold text-danger">Rows to fix ({rowErrors.length}):</p>
            <ul className="space-y-1 text-ink">
              {rowErrors.map((r, idx) => (
                <li key={`${r.row}-${r.field}-${idx}`}>
                  <span className="font-mono font-semibold">Row {r.row}</span>
                  {r.name ? ` (${r.name})` : ""} — <span className="font-semibold">{r.field}:</span> {r.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" block={false} size="sm" onClick={resetAndClose}>
            Cancel
          </Button>
          <Button
            block={false}
            size="sm"
            loading={importStaff.isPending}
            disabled={estimatedRows === 0}
            onClick={submit}
          >
            Import {estimatedRows > 0 ? `${estimatedRows} Staff` : "Staff"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
