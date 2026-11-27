interface SheetExportPayload {
  title: string;
  matrixRows: unknown[][];
  detailRows: unknown[][];
}

const jsonResponse = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const onRequestPost = async ({ request }: { request: Request }): Promise<Response> => {
  try {
    const payload = (await request.json()) as SheetExportPayload;
    if (
      !payload ||
      typeof payload.title !== 'string' ||
      !Array.isArray(payload.matrixRows) ||
      !Array.isArray(payload.detailRows)
    ) {
      return jsonResponse({ error: 'Payload laporan tidak valid.' }, 400);
    }

    return jsonResponse(
      {
        ok: true,
        title: payload.title,
        rowCount: payload.matrixRows.length,
        detailRowCount: payload.detailRows.length,
      },
      200
    );
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Gagal ekspor sheet.' },
      500
    );
  }
};
