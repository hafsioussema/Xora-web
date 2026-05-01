import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function buildCsp(hostname: string): string {
  const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
  const baseDirectives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  ];

  if (isLocalHost) {
    baseDirectives.push(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' localhost:* 127.0.0.1:* chrome-extension:* moz-extension:* safari-extension:*",
      "connect-src 'self' localhost:* 127.0.0.1:* ws: wss: https://docs.hedera.com",
      "frame-src 'self' localhost:* 127.0.0.1:*",
    );
  } else {
    baseDirectives.push(
      "script-src 'self' 'unsafe-inline'",
      "connect-src 'self' https:",
      "frame-src 'self'",
      'upgrade-insecure-requests',
    );
  }

  return baseDirectives.join('; ');
}

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set('Content-Security-Policy', buildCsp(request.nextUrl.hostname));
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-site');
  response.headers.set('X-DNS-Prefetch-Control', 'off');

  return response;
}

export const config = {
  matcher: '/:path*',
};
