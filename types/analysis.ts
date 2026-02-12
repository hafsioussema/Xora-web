export interface AnalysisResponse {
    detectedType: string;
    confidenceScore: number;
    summary: string;
    features: string[];
    parameters: Record<string, any>;
    risks: string[];
}
