type LogLevel = 'info' | 'warn' | 'error';

type TradingLogEvent = {
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

export class TradingLogger {
  static logEvent(type: string, payload?: Record<string, unknown>, level: LogLevel = 'info') {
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

  static logPrediction(prediction: string, confidence: number, modelType: string) {
    TradingLogger.logEvent('prediction', { prediction, confidence, modelType });
  }

  static logError(context: string, error: string) {
    TradingLogger.logEvent('error', { context, error }, 'error');
  }
}
