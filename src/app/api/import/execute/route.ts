import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import * as XLSX from 'xlsx';
import { 
  normalizePhone, 
  normalizeUrl, 
  generateFingerprint, 
  generateSlug, 
  cleanText 
} from '@/lib/import-utils';

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.id;

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const mappingStr = formData.get('mapping') as string;
    const jobId = formData.get('jobId') as string || `import-${Date.now()}`;

    if (!file || !mappingStr) {
      return NextResponse.json({ error: 'Missing file or mapping data' }, { status: 400 });
    }

    const mapping = JSON.parse(mappingStr);
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    
    // Convert to JSON with raw values
    const rawData = XLSX.utils.sheet_to_json(worksheet) as any[];

    const stats = {
      total: rawData.length,
      imported: 0,
      skipped: 0,
      invalid: 0,
      errors: [] as string[]
    };

    const processBatchSize = 100;
    
    // Pre-process batches to minimize database roundtrips
    for (let i = 0; i < rawData.length; i += processBatchSize) {
      const chunk = rawData.slice(i, i + processBatchSize);
      const candidates: any[] = [];
      const fingerprints: string[] = [];

      for (const row of chunk) {
        try {
          const getValue = (field: string) => {
            const headerName = mapping[field];
            return headerName ? row[headerName] : null;
          };

          const name = cleanText(getValue('name'));
          if (!name) {
            stats.invalid++;
            continue;
          }

          const phone = normalizePhone(getValue('phone'));
          const address = cleanText(getValue('address'));
          const city = cleanText(getValue('city'));
          const state = cleanText(getValue('state'));
          const zip = cleanText(getValue('zip'));
          const website = normalizeUrl(getValue('website'));
          const email = cleanText(getValue('email'));
          const category = cleanText(getValue('category'));
          const rating = parseFloat(getValue('rating')) || null;
          const reviewCount = parseInt(getValue('reviewCount')) || null;

          const fingerprint = generateFingerprint(name, phone, address);
          
          // Internal deduplication within the batch
          if (fingerprints.includes(fingerprint)) {
            stats.skipped++;
            continue;
          }

          candidates.push({
            userId,
            name,
            phone,
            address,
            city,
            state,
            zip,
            website,
            email,
            category,
            rating,
            reviewCount,
            fingerprint,
            jobId,
            slug: generateSlug(name, city || state || 'imported'),
            source: 'Excel Import',
            sourceUrl: `import-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 7)}`
          });
          fingerprints.push(fingerprint);
        } catch (e: any) {
          if (stats.errors.length < 10) stats.errors.push(`Row ${i + chunk.indexOf(row) + 1}: ${e.message}`);
          stats.invalid++;
        }
      }

      if (candidates.length > 0) {
        // Find existing fingerprints in DB for this batch
        const existing = await prisma.business.findMany({
          where: { 
            fingerprint: { in: fingerprints },
            userId: userId
          },
          select: { fingerprint: true }
        });
        
        const existingSet = new Set(existing.map(e => e.fingerprint));
        const finalToInsert = candidates.filter(c => !existingSet.has(c.fingerprint));
        
        stats.skipped += (candidates.length - finalToInsert.length);

        if (finalToInsert.length > 0) {
          await prisma.business.createMany({
            data: finalToInsert,
            skipDuplicates: true
          });
          stats.imported += finalToInsert.length;
        }
      }
    }

    return NextResponse.json(stats);
  } catch (error: any) {
    console.error('[IMPORT_EXECUTE_ERROR]', error);
    return NextResponse.json({ error: 'Import failed: ' + error.message }, { status: 500 });
  }
}
