import { list, put } from '@vercel/blob';
import type { IncomingMessage, ServerResponse } from 'node:http';

const PUBLIC_BLOB_BASE = 'https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall';
const PUBLIC_MANIFEST_URL = `${PUBLIC_BLOB_BASE}/manifest/awk_322_manifest.json`;

interface VercelRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
  query?: Record<string, string | string[]>;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  try {
    if (req.method === 'GET') {
      const prefixParam =
        typeof req.query?.prefix === 'string' ? req.query.prefix : 'glimmerfall/';

      if (token) {
        const result = await list({ prefix: prefixParam, limit: 100, token });
        res.status(200).json({
          mode: 'vercel-blob-sdk',
          store: 'store_wqnuijtdmorxprhl',
          prefix: prefixParam,
          blobs: result.blobs,
          hasMore: result.hasMore,
          manifestUrl: PUBLIC_MANIFEST_URL,
        });
        return;
      }

      // Seamless public CDN fallback when BLOB_READ_WRITE_TOKEN is not injected
      res.status(200).json({
        mode: 'public-cdn-fallback',
        store: 'store_wqnuijtdmorxprhl',
        manifestUrl: PUBLIC_MANIFEST_URL,
        baseCdnUrl: PUBLIC_BLOB_BASE,
      });
      return;
    }

    if (req.method === 'POST') {
      if (!token) {
        res.status(503).json({
          error: 'BLOB_READ_WRITE_TOKEN is required to upload shareable Hero Cards to Vercel Blob.',
        });
        return;
      }

      const payload = (typeof req.body === 'object' && req.body ? req.body : {}) as {
        filename?: string;
        content?: string;
        contentType?: string;
      };

      const safeName = (payload.filename ?? `hero-card-${Date.now()}.json`).replace(
        /[^a-zA-Z0-9._-]/g,
        '_'
      );
      const bodyStr = payload.content ?? '{}';
      const uploaded = await put(`glimmerfall/idle-hero-cards/${safeName}`, bodyStr, {
        access: 'public',
        contentType: payload.contentType ?? 'application/json',
        token,
      });

      res.status(201).json({
        uploadedUrl: uploaded.url,
        pathname: uploaded.pathname,
      });
      return;
    }

    res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected Blob error';
    res.status(500).json({ error: message });
  }
}
