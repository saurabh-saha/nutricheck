// Cloudflare R2 through its S3 API, signed by hand (AWS Signature V4) so we need no SDK.
// Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (an R2 API token with Object Read & Write
// on that bucket). Keys never leave the server: the browser gets a short-lived signed upload URL instead.
import crypto from 'node:crypto';

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const sha256hex = (data) => crypto.createHash('sha256').update(data).digest('hex');
// RFC 3986 encoding, as S3 wants it (keeps / in paths when asked).
const enc = (s, keepSlash = false) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(keepSlash ? /%2F/g : /$^/, '/');
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); // 20130524T000000Z

function signingKey(secret, date, region, service) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, date), region), service), 'aws4_request');
}

/**
 * A presigned URL (query-string auth), for a browser to PUT or GET one object directly.
 * { method, host, path, region, accessKeyId, secretAccessKey, expires (s), now } -> URL string
 */
export function presignUrl({ method, host, path, region = 'auto', service = 's3', accessKeyId, secretAccessKey, expires = 600, now = new Date() }) {
  const amzDate = stamp(now), date = amzDate.slice(0, 8);
  const scope = `${date}/${region}/${service}/aws4_request`;
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  };
  const qs = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(query[k])}`).join('&');
  const canonical = [method, enc(path, true), qs, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  const signature = crypto.createHmac('sha256', signingKey(secretAccessKey, date, region, service)).update(toSign).digest('hex');
  return `https://${host}${enc(path, true)}?${qs}&X-Amz-Signature=${signature}`;
}

/** Headers for a signed server-side request (header auth). */
export function signedHeaders({ method, host, path, query = '', region = 'auto', service = 's3', accessKeyId, secretAccessKey, now = new Date(), body = '' }) {
  const amzDate = stamp(now), date = amzDate.slice(0, 8);
  const scope = `${date}/${region}/${service}/aws4_request`;
  const payloadHash = sha256hex(body);
  const headers = { host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const names = Object.keys(headers).sort();
  const canonical = [method, enc(path, true), query, names.map((n) => `${n}:${headers[n]}\n`).join(''), names.join(';'), payloadHash].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  const signature = crypto.createHmac('sha256', signingKey(secretAccessKey, date, region, service)).update(toSign).digest('hex');
  return { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}` };
}

// ---- The videos bucket ----
const cfg = () => ({
  accountId: process.env.R2_ACCOUNT_ID,
  bucket: process.env.R2_BUCKET || 'nutricheck-videos',
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
});
export const r2Configured = () => { const c = cfg(); return Boolean(c.accountId && c.accessKeyId && c.secretAccessKey); };
const hostOf = (c) => `${c.accountId}.r2.cloudflarestorage.com`;

/** A 10-minute signed URL to upload one object. */
export const presignUpload = (key) => { const c = cfg(); return presignUrl({ method: 'PUT', host: hostOf(c), path: `/${c.bucket}/${key}`, ...c }); };

/** Every object key in the bucket (up to 1000, plenty for exercise videos). */
export async function listKeys() {
  const c = cfg();
  const query = 'list-type=2&max-keys=1000';
  const path = `/${c.bucket}`;
  const res = await fetch(`https://${hostOf(c)}${path}?${query}`, { headers: signedHeaders({ method: 'GET', host: hostOf(c), path, query, ...c }) });
  if (!res.ok) throw new Error(`R2 list failed (${res.status})`);
  const xml = await res.text();
  return [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]);
}

/** Delete one object. */
export async function deleteKey(key) {
  const c = cfg();
  const path = `/${c.bucket}/${key}`;
  const res = await fetch(`https://${hostOf(c)}${enc(path, true)}`, { method: 'DELETE', headers: signedHeaders({ method: 'DELETE', host: hostOf(c), path, ...c }) });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed (${res.status})`);
}
