// OpenChamber usage provider backed by `agy -p "/usage"`. No dependencies.
import http from 'node:http';
import { execFile } from 'node:child_process';

const PORT = Number(process.env.OPENCHAMBER_SERVICE_PORT);
const TOKEN = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
const HOUR = 3600;

const runAgy = () => new Promise((resolve, reject) => {
  execFile(
    'agy',
    ['-p', '/usage', '--output-format', 'json', '--print-timeout', '30s'],
    { timeout: 45_000, maxBuffer: 1024 * 1024 },
    (error, stdout) => (error ? reject(error) : resolve(stdout)),
  );
});

// The slash command answers a JSON envelope with `command.name: "usage"` and
// `command.data.groups[].buckets[]`; it is handled by the CLI, not a model turn.
const parse = (stdout) => {
  const result = JSON.parse(stdout);
  if (result?.command?.name !== 'usage') throw new Error('agy did not answer /usage');
  const windows = {};
  for (const group of result.command.data?.groups ?? []) {
    for (const bucket of group.buckets ?? []) {
      const remaining = bucket.remaining_fraction;
      if (typeof remaining !== 'number' || !Number.isFinite(remaining)) continue;
      const weekly = bucket.window === 'weekly';
      const resetMs = Date.parse(bucket.reset_time ?? '');
      windows[`${group.name.replace(/ models$/i, '')} ${weekly ? '1w' : '5h'}`] = {
        usedPercent: Math.round((1 - remaining) * 1000) / 10,
        windowSeconds: weekly ? 7 * 24 * HOUR : 5 * HOUR,
        resetAt: resetMs > 0 ? resetMs : null, // 1970-01-01 means "no reset yet"
      };
    }
  }
  return windows;
};

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

http.createServer(async (req, res) => {
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(res, 401, { error: 'unauthorized' });
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
  if (req.method !== 'POST' || req.url !== '/quota') return send(res, 404, { error: 'not found' });

  let body = '';
  for await (const chunk of req) body += chunk;
  try {
    if (JSON.parse(body).method !== 'usage.read') throw new Error('unknown method');
    const windows = parse(await runAgy());
    if (Object.keys(windows).length === 0) throw new Error('agy printed no usage rows');
    send(res, 200, {
      ok: true,
      data: { ok: true, configured: true, planLabel: 'Antigravity', usage: { windows } },
    });
  } catch (error) {
    send(res, 200, {
      ok: true,
      data: {
        ok: false,
        configured: true,
        error: String(error?.message ?? error).slice(0, 2000),
        usage: null,
      },
    });
  }
}).listen(PORT, '127.0.0.1');
