import { NextResponse } from 'next/server';
import { PEN_MODEL_URL } from '@imbustai/letters/pen';
import { requireAdmin } from '@/lib/require-admin';

// GET /api/admin/pengpt — the PenGPT handwriting model (5.8 MB, Apache-2.0)
// for the hands and pens on an engine-voss Story's page, which writes previews in the browser. GitHub serves
// the release without CORS, so the server fetches it once and keeps it.

let model: Promise<ArrayBuffer> | null = null;

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  model ??= fetch(PEN_MODEL_URL).then((res) => {
    if (!res.ok) throw new Error(`PenGPT model: ${res.status}`);
    return res.arrayBuffer();
  });
  try {
    return new NextResponse(await model, {
      headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=604800, immutable' },
    });
  } catch {
    model = null;
    return NextResponse.json({ error: 'model_unavailable' }, { status: 502 });
  }
}
