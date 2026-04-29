type LogLevel = 'info' | 'warn' | 'error';

type TradingLogEvent = {
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

const SESSION_KEY = 'trading_session_id';
const CORRELATION_KEY = 'trading_correlation_id';

export class TradingLogger {
  private static instance: TradingLogger | null = null;

  private constructor() {}

  static getSessionId(): string {
    if (typeof window === 'undefined') return 'server';
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  }

  static getCorrelationId(): string {
    if (typeof window === 'undefined') return 'server';
    const existing = sessionStorage.getItem(CORRELATION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem(CORRELATION_KEY, id);
    return id;
  }

  private resolveTradingApiBase(): string {
    const configured = process.env.NEXT_PUBLIC_TRADING_API_URL;
    if (configured) return configured.replace(/\/+$/, '');
    if (typeof window !== 'undefined') {
      return `${window.location.protocol}//${window.location.hostname}:8001`;
    }
    return 'http://127.0.0.1:8001';
  }

  private getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return (
      localStorage.getItem('access_token') ||
      sessionStorage.getItem('access_token') ||
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')
    );
  }

  static getInstance(): TradingLogger {
    if (!TradingLogger.instance) {
      TradingLogger.instance = new TradingLogger();
    }
    return TradingLogger.instance;
  }

  private logEventImpl(type: string, payload?: Record<string, unknown>, level: LogLevel = 'info') {
    const event: TradingLogEvent = {
      type,
      timestamp: new Date().toISOString(),
      payload,
    };

    const message = `[TradingLogger] ${type}`;
    if (level === 'error') {
      console.error(message, event);
    } else if (level === 'warn') {
      console.warn(message, event);
    } else {
      console.log(message, event);
    }
    this.shipEvent(type, payload).catch(() => {});
  }

  private logPredictionImpl(prediction: string, confidence: number, modelType: string) {
    this.logEventImpl('prediction', { prediction, confidence, modelType });
  }

  private logErrorImpl(context: string, error: string) {
    this.logEventImpl('error', { context, error }, 'error');
  }

  private async shipEvent(eventName: string, payload?: Record<string, unknown>) {
    if (typeof window === 'undefined') return;
    const token = this.getAccessToken();
    if (!token) return;

    const body = {
      event_name: eventName,
      user_id: localStorage.getItem('user_id') || undefined,
      session_id: TradingLogger.getSessionId(),
      tab: typeof payload?.tab === 'string' ? payload.tab : undefined,
      properties: payload || {},
    };
    await fetch(`${this.resolveTradingApiBase()}/api/v1/monitoring/product/events`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-correlation-id': TradingLogger.getCorrelationId(),
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  }

  // Static convenience methods (called throughout the codebase)
  static logEvent(type: string, payload?: Record<string, unknown>, level: LogLevel = 'info') {
    return TradingLogger.getInstance().logEventImpl(type, payload, level);
  }

  static logPrediction(prediction: string, confidence: number, modelType: string) {
    return TradingLogger.getInstance().logPredictionImpl(prediction, confidence, modelType);
  }

  static logError(context: string, error: string) {
    return TradingLogger.getInstance().logErrorImpl(context, error);
  }
}
