type LogLevel = 'info' | 'warn' | 'error';

type TradingLogEvent = {
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

export class TradingLogger {
  private static instance: TradingLogger | null = null;

  private constructor() {}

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
      return;
    }
    if (level === 'warn') {
      console.warn(message, event);
      return;
    }
    console.log(message, event);
  }

  private logPredictionImpl(prediction: string, confidence: number, modelType: string) {
    this.logEventImpl('prediction', { prediction, confidence, modelType });
  }

  private logErrorImpl(context: string, error: string) {
    this.logEventImpl('error', { context, error }, 'error');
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
