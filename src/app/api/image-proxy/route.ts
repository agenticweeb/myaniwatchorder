import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTS = new Set([
  's4.anilist.co',
  'cdn.myanimelist.net',
  'media.kitsu.app',
  'img1.ak.crunchyroll.com',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB cap

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const imageUrl = searchParams.get('url');

  if (!imageUrl || imageUrl.length > 1024) {
    return new NextResponse('Missing or invalid parameter: url', { status: 400 });
  }

  try {
    const targetUrl = new URL(imageUrl);
    const domain = targetUrl.hostname;
    if (targetUrl.protocol !== 'https:' || !ALLOWED_HOSTS.has(domain)) {
      return new NextResponse('Unsupported image host', { status: 400 });
    }

    // Simulate browser headers to bypass CDN locks
    const headers: HeadersInit = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    };

    if (domain.includes('myanimelist.net')) {
      headers['Referer'] = 'https://myanimelist.net/';
    } else if (domain.includes('anilist.co')) {
      headers['Referer'] = 'https://anilist.co/';
    }

    const response = await fetch(targetUrl.toString(), {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });

    if (response.status >= 300 && response.status < 400) {
      return new NextResponse('Upstream redirect blocked', { status: 403 });
    }

    if (!response.ok) {
      return new NextResponse('Upstream proxy failure', { status: response.status });
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/') || contentType.includes('svg')) {
      return new NextResponse('Unsupported content type', { status: 415 });
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return new NextResponse('Image too large', { status: 413 });
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      return new NextResponse('Image too large', { status: 413 });
    }

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'public, max-age=31536000, immutable', // Cache for 1 year
      },
    });
  } catch (error) {
    console.error('Image proxy process error:', error);
    return new NextResponse('Proxy Server Error', { status: 500 });
  }
}
