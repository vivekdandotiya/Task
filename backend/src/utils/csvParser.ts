export interface RawCSVRow {
  date: string;
  description: string;
  paid_by: string;
  amount: string;
  currency: string;
  split_type: string;
  split_with: string;
  split_details: string;
  notes: string;
}

export const parseCSVLine = (line: string): string[] => {
  const fields: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      // Toggle quote state
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      // End of field
      fields.push(currentField.trim());
      currentField = '';
    } else {
      currentField += char;
    }
  }
  // Push the final field
  fields.push(currentField.trim());

  // Post-process fields to remove surrounding quotes if any
  return fields.map((f) => {
    let clean = f;
    if (clean.startsWith('"') && clean.endsWith('"')) {
      clean = clean.slice(1, -1);
    }
    return clean.trim();
  });
};

export const parseCSV = (csvContent: string): RawCSVRow[] => {
  // Normalize line endings and split
  const lines = csvContent.replace(/\r\n/g, '\n').split('\n').filter(l => l.trim().length > 0);
  
  if (lines.length === 0) {
    return [];
  }

  // Parse header row
  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
  const rows: RawCSVRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const fields = parseCSVLine(lines[i]);
    
    // Skip empty lines or malformed lines that don't match header length roughly
    if (fields.length < headers.length - 2) {
      continue;
    }

    const rowObj: Partial<RawCSVRow> = {};
    headers.forEach((header, index) => {
      const val = fields[index] !== undefined ? fields[index] : '';
      (rowObj as any)[header] = val;
    });

    rows.push({
      date: rowObj.date || '',
      description: rowObj.description || '',
      paid_by: rowObj.paid_by || '',
      amount: rowObj.amount || '',
      currency: rowObj.currency || '',
      split_type: rowObj.split_type || '',
      split_with: rowObj.split_with || '',
      split_details: rowObj.split_details || '',
      notes: rowObj.notes || '',
    });
  }

  return rows;
};
