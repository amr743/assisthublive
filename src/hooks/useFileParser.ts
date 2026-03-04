import { useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

export interface ParsedFile {
  data: Record<string, any>[];
  rawHeaders: string[];
  fileType: 'xlsx' | 'csv' | 'unknown';
  rowCount: number;
}

export interface ParseDiagnostics {
  fileName: string;
  fileType: 'xlsx' | 'csv' | 'unknown';
  rawHeaders: string[];
  rowCount: number;
  error: string | null;
}

export function useFileParser() {
  const [diagnostics, setDiagnostics] = useState<ParseDiagnostics | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const parseFile = useCallback(async (file: File): Promise<ParsedFile> => {
    setIsParsing(true);
    setDiagnostics(null);

    const isCSV = file.name.toLowerCase().endsWith('.csv');
    const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
    const fileType: ParsedFile['fileType'] = isExcel ? 'xlsx' : isCSV ? 'csv' : 'unknown';

    try {
      let data: Record<string, any>[] = [];
      let rawHeaders: string[] = [];

      if (isExcel) {
        // Use SheetJS for XLSX/XLS files — scan all sheets
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          if (!sheet || !sheet['!ref']) continue;

          // Get raw headers from the first row of this sheet
          const range = XLSX.utils.decode_range(sheet['!ref']);
          const sheetHeaders: string[] = [];
          for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: range.s.r, c: col });
            const cell = sheet[cellAddress];
            if (cell && cell.v !== undefined) {
              sheetHeaders.push(String(cell.v).trim());
            }
          }

          // Use headers from first sheet that has them, or merge if same structure
          if (rawHeaders.length === 0) {
            rawHeaders = sheetHeaders;
          }

          // Convert sheet to JSON array with headers
          const sheetData = XLSX.utils.sheet_to_json(sheet, { 
            defval: '',
            raw: false 
          }) as Record<string, any>[];

          if (sheetData.length > 0) {
            data.push(...sheetData);
          }
        }
      } else if (isCSV) {
        // Use PapaParse for CSV with BOM stripping and auto-delimiter
        data = await new Promise<Record<string, any>[]>((resolve, reject) => {
          Papa.parse(file, {
            header: true,
            skipEmptyLines: 'greedy',
            transformHeader: (header: string) => {
              // Strip BOM character
              return header.replace(/^\uFEFF/, '').trim();
            },
            complete: (results) => {
              rawHeaders = results.meta.fields || [];
              resolve(results.data as Record<string, any>[]);
            },
            error: (error: any) => {
              reject(error);
            }
          });
        });
      } else {
        const diag: ParseDiagnostics = {
          fileName: file.name,
          fileType: 'unknown',
          rawHeaders: [],
          rowCount: 0,
          error: 'Unsupported file format. Please use .csv, .xlsx, or .xls files.'
        };
        setDiagnostics(diag);
        setIsParsing(false);
        return { data: [], rawHeaders: [], fileType: 'unknown', rowCount: 0 };
      }

      // If XLSX, rawHeaders may already be set; if CSV, they come from PapaParse
      if (rawHeaders.length === 0 && data.length > 0) {
        rawHeaders = Object.keys(data[0]);
      }

      const diag: ParseDiagnostics = {
        fileName: file.name,
        fileType,
        rawHeaders,
        rowCount: data.length,
        error: data.length === 0 ? 'No data rows found in the file.' : null
      };
      setDiagnostics(diag);
      setIsParsing(false);

      return { data, rawHeaders, fileType, rowCount: data.length };
    } catch (err: any) {
      const diag: ParseDiagnostics = {
        fileName: file.name,
        fileType,
        rawHeaders: [],
        rowCount: 0,
        error: `Failed to parse file: ${err.message}`
      };
      setDiagnostics(diag);
      setIsParsing(false);
      return { data: [], rawHeaders: [], fileType, rowCount: 0 };
    }
  }, []);

  return { parseFile, diagnostics, isParsing };
}
