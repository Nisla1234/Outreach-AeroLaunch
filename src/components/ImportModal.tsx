import { useState, type ChangeEvent } from 'react';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, X } from 'lucide-react';
import type { School, SchoolInput } from '../types/domain';
import {
  analyzeSchoolImport,
  parseSpreadsheetBytes,
  type ImportAnalysisResult,
} from '../utils/importExport';

interface ImportModalProps {
  existingSchools: School[];
  onClose: () => void;
  onImport: (schools: SchoolInput[], fileName: string) => Promise<void>;
}

export function ImportModal({ existingSchools, onClose, onImport }: ImportModalProps) {
  const [fileName, setFileName] = useState('');
  const [analysis, setAnalysis] = useState<ImportAnalysisResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const rows = parseSpreadsheetBytes(buffer, file.name);
      if (rows.length === 0) {
        setError('No data rows found in the uploaded file.');
        setAnalysis(null);
        return;
      }
      const result = analyzeSchoolImport(rows, existingSchools);
      setAnalysis(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse file.');
      setAnalysis(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!analysis || analysis.validNew.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      await onImport(analysis.validNew, fileName || 'Spreadsheet');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#6A428C] dark:text-[#F9A638]" />
            <h2 id="import-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Import Schools (CSV or Excel)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Upload a <span className="font-mono-tabular">.csv</span> or{' '}
            <span className="font-mono-tabular">.xlsx</span> file with at least{' '}
            <span className="font-semibold">Name</span> and <span className="font-semibold">Country</span>{' '}
            columns. Duplicates matching existing names/countries or website URLs are automatically skipped.
          </p>

          <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-[#6A428C] dark:hover:border-[#F9A638] transition-colors">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="sr-only"
            />
            <span className="text-sm font-semibold text-[#6A428C] dark:text-[#F9A638]">
              {fileName ? `Selected: ${fileName}` : 'Choose CSV or Excel file'}
            </span>
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {analysis && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3">
                  <div className="text-xs text-emerald-800 dark:text-emerald-300">Ready to Import</div>
                  <div className="text-xl font-bold font-mono-tabular text-emerald-900 dark:text-emerald-200">
                    {analysis.validNew.length}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3">
                  <div className="text-xs text-amber-800 dark:text-amber-300">Duplicates Skipped</div>
                  <div className="text-xl font-bold font-mono-tabular text-amber-900 dark:text-amber-200">
                    {analysis.duplicates.length}
                  </div>
                </div>
                <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3">
                  <div className="text-xs text-red-800 dark:text-red-300">Invalid Rows</div>
                  <div className="text-xl font-bold font-mono-tabular text-red-900 dark:text-red-200">
                    {analysis.invalid.length}
                  </div>
                </div>
              </div>

              {analysis.duplicates.length > 0 && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5 max-h-36 overflow-y-auto">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Detected Duplicates (will not be imported)
                  </div>
                  {analysis.duplicates.map((d) => (
                    <div key={`${d.rowIndex}-${d.incoming.name}`} className="text-xs text-amber-800 dark:text-amber-300">
                      Row {d.rowIndex}: {d.incoming.name} ({d.incoming.country}) — {d.reason} ({d.matchedExistingName})
                    </div>
                  ))}
                </div>
              )}

              {analysis.invalid.length > 0 && (
                <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 p-3 space-y-1 max-h-28 overflow-y-auto">
                  <div className="text-xs font-semibold text-red-900 dark:text-red-200">Invalid Rows</div>
                  {analysis.invalid.map((inv) => (
                    <div key={inv.rowIndex} className="text-xs text-red-800 dark:text-red-300">
                      Row {inv.rowIndex} ({inv.rawName}): {inv.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!analysis || analysis.validNew.length === 0 || importing}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#6A428C] hover:bg-[#583576] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[#F9A638]" />
              {importing
                ? 'Importing...'
                : `Import ${analysis?.validNew.length ?? 0} New Schools`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
