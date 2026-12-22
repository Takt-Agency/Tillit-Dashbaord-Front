// Files made in the browser: CSV for spreadsheets, JSON for a person's data.
function save(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const day = () => new Date().toLocaleDateString('sv-SE');

const cell = (value: string | number | null | undefined) => {
  let text = String(value ?? '');
  // a name starting with = + - @ would run as a formula in Excel
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (typeof value === 'number') text = text.replace('.', ',');
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Semicolons and a BOM: opens directly in a French Excel. */
export function downloadCsv<T>(name: string, rows: T[], columns: [string, (row: T) => string | number | null | undefined][]) {
  const lines = [columns.map(([label]) => cell(label)), ...rows.map((r) => columns.map(([, get]) => cell(get(r))))];
  save('\ufeff' + lines.map((l) => l.join(';')).join('\r\n'), 'text/csv;charset=utf-8', `tillit-${name}-${day()}.csv`);
}

export const downloadJson = (name: string, data: unknown) => save(JSON.stringify(data, null, 2), 'application/json', `tillit-${name}-${day()}.json`);

/** 2026-12-22, for the date columns of a CSV. */
export const csvDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('sv-SE') : '');
