import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // Get headers (first row)
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
    
    if (data.length === 0) {
      return NextResponse.json({ error: 'File is empty' }, { status: 400 });
    }

    const headers = data[0] as string[];
    const validHeaders = headers.map((h, i) => ({
      index: i,
      name: String(h || `Column ${i + 1}`).trim()
    })).filter(h => h.name !== '');

    // Provide a preview of the first 5 data rows
    const preview = data.slice(1, 6).map(row => {
      const rowData: Record<string, any> = {};
      validHeaders.forEach(h => {
        rowData[h.name] = row[h.index];
      });
      return rowData;
    });

    return NextResponse.json({
      headers: validHeaders,
      preview,
      totalRows: Math.max(0, data.length - 1)
    });
  } catch (error: any) {
    console.error('[IMPORT_ANALYZE_ERROR]', error);
    return NextResponse.json({ error: 'Failed to analyze file: ' + error.message }, { status: 500 });
  }
}
