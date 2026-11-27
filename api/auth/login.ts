import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = (typeof req.body === 'object' && req.body ? req.body : {}) as {
    handle?: string;
  };
  const username = (body.handle ?? 'Warden').trim().slice(0, 32) || 'Warden';

  res.status(200).json({
    accountId: `gf_${Buffer.from(username).toString('hex').slice(0, 12)}`,
    username,
    factionAllegiance: 'Solari',
    linkedPillars: {
      tcg: true,
      mmo: true,
      idle: true,
    },
    jwtToken: `gf_bridge_preview_${Date.now()}`,
  });
}
