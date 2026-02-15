export interface AnalysisResponse {
    detectedType: string;
    confidenceScore: number;
    summary: string;
    features: string[];
    parameters: Record<string, any>;
    risks: string[];
    suggestions?: string[];       // AI improvement suggestions
    isValid?: boolean;            // Is the prompt a valid smart contract request?
    clarification?: string | null; // If not valid or ambiguous, explains why
}
