import type { APIRoute } from 'astro';
import type { SheetExportPayload } from '../../../utils/google-sheet.util';

export const POST: APIRoute = async ({ request }) => {
  try {
    const payload = (await request.json()) as SheetExportPayload;
    if (!payload?.matrixRows || !Array.isArray(payload.matrixRows)) {
      return new Response(JSON.stringify({ error: 'Payload laporan tidak valid.' }), {
        status: 400,
      });
    }

    // Hubungkan ke Google Sheets API v4 menggunakan Service Account / OAuth token di sisi server
    // untuk membuat spreadsheet baru dan menulis `matrixRows` (Sheet 1) + `detailRows` (Sheet 2).
    return new Response(
      JSON.stringify({
        ok: true,
        title: payload.title,
        rowCount: payload.matrixRows.length,
        detailRowCount: payload.detailRows.length,
      }),
      { status: 200 }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Gagal ekspor sheet.' }),
      { status: 500 }
    );
  }
};