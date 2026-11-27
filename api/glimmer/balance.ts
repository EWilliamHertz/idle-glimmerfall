import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  method?: string;
  headers: IncomingMessage['headers'];
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Universe JWT Bearer token' });
    return;
  }

  res.status(200).json({
    sharedLedgerGlimmer: 1250,
    lastLedgerTxId: 'tx_awakening_genesis_001',
    updatedAtIso: new Date().toISOString(),
    serverAuthoritative: true,
  });
}
