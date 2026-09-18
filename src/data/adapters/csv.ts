import { AdapterError } from './parseContext';
/** CSV records are validated by the provider schema after decoding. Handles BOM, CRLF and quoted commas/newlines. */
export function csvRecords(text: string): Record<string, string>[] {
  const input = text.replace(/^\uFEFF/, ''); const rows: string[][] = []; let row: string[] = []; let field = ''; let quoted = false; let closed = false;
  const invalid = () => { throw new AdapterError('INVALID_PAYLOAD', 'Malformed provider CSV'); };
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) { if (char === '"') { if (input[index + 1] === '"') { field += '"'; index++; } else { quoted = false; closed = true; } } else field += char; continue; }
    if (char === '"') { if (field || closed) invalid(); quoted = true; }
    else if (char === ',') { row.push(field); field = ''; closed = false; }
    else if (char === '\r' || char === '\n') { if (char === '\r' && input[index + 1] === '\n') index++; row.push(field); rows.push(row); row = []; field = ''; closed = false; }
    else { if (closed) invalid(); field += char; }
  }
  if (quoted) invalid(); if (field || row.length || closed) { row.push(field); rows.push(row); }
  const header = rows.shift(); if (!header?.length || new Set(header).size !== header.length || header.some(key => !key)) invalid();
  return rows.filter(row => row.some(value => value !== '')).map(row => { if (row.length !== header!.length) invalid(); return Object.fromEntries(header!.map((key, index) => [key, row[index]])); });
}
