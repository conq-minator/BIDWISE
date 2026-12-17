import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import Papa from "papaparse";
import ExcelJS from "exceljs";
import JSZip from "jszip";

export interface ExtractedDocument {
  filename: string;
  text: string;
  isScannedPdf: boolean;
  pageCount?: number;
  error?: string;
}

export async function parseUploadedFile(
  filename: string,
  buffer: Buffer
): Promise<ExtractedDocument[]> {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".zip")) {
    const zip = await JSZip.loadAsync(buffer);
    const results: ExtractedDocument[] = [];
    for (const [entryName, fileObj] of Object.entries(zip.files)) {
      if (fileObj.dir) continue;
      if (
        entryName.startsWith("__MACOSX") ||
        entryName.split("/").pop()?.startsWith(".")
      ) {
        continue;
      }
      const ext = entryName.toLowerCase();
      if (
        ext.endsWith(".pdf") ||
        ext.endsWith(".docx") ||
        ext.endsWith(".md") ||
        ext.endsWith(".txt")
      ) {
        const entryBuf = await fileObj.async("nodebuffer");
        const parsed = await parseSingleDocument(entryName, entryBuf);
        results.push(parsed);
      }
    }
    return results;
  }

  return [await parseSingleDocument(filename, buffer)];
}

async function parseSingleDocument(
  filename: string,
  buffer: Buffer
): Promise<ExtractedDocument> {
  const lower = filename.toLowerCase();

  try {
    if (lower.endsWith(".pdf")) {
      const uint8 = new Uint8Array(buffer);
      const pdf = await getDocumentProxy(uint8);
      const { text, totalPages } = await extractText(pdf, { mergePages: true });
      const cleaned = (text || "").trim();
      const isScannedPdf = cleaned.length < 40 && totalPages > 0;
      return {
        filename,
        text: cleaned,
        isScannedPdf,
        pageCount: totalPages,
      };
    }

    if (lower.endsWith(".docx")) {
      const res = await mammoth.extractRawText({ buffer });
      return {
        filename,
        text: (res.value || "").trim(),
        isScannedPdf: false,
      };
    }

    // .md, .txt, or fallback text
    return {
      filename,
      text: buffer.toString("utf-8").trim(),
      isScannedPdf: false,
    };
  } catch (err) {
    return {
      filename,
      text: "",
      isScannedPdf: false,
      error: err instanceof Error ? err.message : "Failed to parse file",
    };
  }
}

export async function parseTabularFile(
  filename: string,
  buffer: Buffer
): Promise<{ headers: string[]; rows: Array<Record<string, string>> }> {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".csv") || lower.endsWith(".tsv")) {
    const csvText = buffer.toString("utf-8");
    const parsed = Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: true,
    });
    const headers = parsed.meta.fields || [];
    const rows = (parsed.data || []).map((row) => {
      const out: Record<string, string> = {};
      for (const h of headers) {
        out[h] = row[h] !== undefined && row[h] !== null ? String(row[h]) : "";
      }
      return out;
    });
    return { headers, rows };
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any);
    const sheet = workbook.worksheets[0];
    if (!sheet) return { headers: [], rows: [] };

    const headers: string[] = [];
    const rows: Array<Record<string, string>> = [];

    sheet.eachRow((row, rowNumber) => {
      const values = row.values as Array<unknown>;
      if (rowNumber === 1) {
        for (let i = 1; i < values.length; i++) {
          headers.push(String(values[i] ?? `Column_${i}`).trim());
        }
      } else {
        const record: Record<string, string> = {};
        let hasValue = false;
        headers.forEach((h, idx) => {
          const cell = values[idx + 1];
          const str = cell !== undefined && cell !== null ? String(cell).trim() : "";
          if (str) hasValue = true;
          record[h] = str;
        });
        if (hasValue) rows.push(record);
      }
    });

    return { headers, rows };
  }

  throw new Error("Unsupported tabular file format. Upload .csv or .xlsx.");
}
