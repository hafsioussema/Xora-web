import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Allow HashPack extension to inject scripts on localhost
  if (request.nextUrl.hostname === 'localhost' || request.nextUrl.hostname === '127.0.0.1') {
    response.headers.set(
      'Content-Security-Policy',
      "default-src 'self' localhost:* 127.0.0.1:*; " +
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' localhost:* 127.0.0.1:* chrome-extension:* moz-extension:* safari-extension:*; " +
      "connect-src 'self' localhost:* 127.0.0.1:* wss:* https://docs.hedera.com; " +
      "img-src 'self' data: https:; " +
      "font-src 'self' data: https://fonts.googleapis.com; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "frame-src 'self' localhost:* 127.0.0.1:*; " +
      "object-src 'none';"
    );
  }

  return response;
}

export const config = {
  matcher: '/:path*',
};
