export const DEFAULT_API_ORIGIN = 'http://localhost:3001';
export const DEFAULT_TRADING_ORIGIN = 'http://localhost:8001';

export function getApiOrigin(): string {
  return process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_ORIGIN;
}

export function getApiBase(): string {
  return `${getApiOrigin()}/api`;
}

export function getTradingOrigin(): string {
  return process.env.NEXT_PUBLIC_TRADING_API_URL || DEFAULT_TRADING_ORIGIN;
}
