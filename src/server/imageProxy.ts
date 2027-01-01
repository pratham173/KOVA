import dns from 'node:dns/promises';
import net from 'node:net';
import type { Request, Response } from 'express';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 6000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (net.isIPv4(lower)) return isPrivateIpv4(lower);
  if (net.isIPv6(lower)) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
      return true;
    }
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIpv4(mapped[1]);
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (net.isIP(h)) return isPrivateIp(h);
  return false;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported protocol.');
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Host not allowed.');
  }
  if (!net.isIP(parsed.hostname)) {
    const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) {
      throw new Error('Resolved host not allowed.');
    }
  }
  return parsed;
}

export async function handleImageProxy(req: Request, res: Response): Promise<void> {
  const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!raw || raw.length > 2048) {
    res.status(400).json({ error: 'Missing or invalid url query parameter.' });
    return;
  }

  let targetUrl: URL;
  try {
    targetUrl = await assertPublicHttpUrl(raw);
  } catch {
    res.status(400).json({ error: 'Image URL is not permitted.' });
    return;
  }

  try {
    let currentUrl = targetUrl;
    let upstream: globalThis.Response | null = null;

    for (let redirects = 0; redirects < 4; redirects += 1) {
      upstream = await fetch(currentUrl.toString(), {
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
          'User-Agent': 'KOVA-Studio-ImageProxy/1.0',
        },
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) {
          res.status(502).json({ error: 'Invalid redirect from image host.' });
          return;
        }
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await assertPublicHttpUrl(nextUrl.toString());
        continue;
      }
      break;
    }

    if (!upstream || !upstream.ok) {
      res.status(502).json({ error: 'Could not load image from upstream host.' });
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      res.status(415).json({ error: 'Upstream resource is not an image.' });
      return;
    }

    const contentLengthHeader = Number(upstream.headers.get('content-length') || '0');
    if (contentLengthHeader > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'Image exceeds maximum allowed size.' });
      return;
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'Image size is out of bounds.' });
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(Buffer.from(arrayBuf));
  } catch {
    res.status(502).json({ error: 'Failed to fetch image.' });
  }
}
