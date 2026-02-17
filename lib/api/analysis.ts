import axios from 'axios';
import { AnalysisResponse } from '../../types/analysis';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function analyzeIntent(prompt: string): Promise<AnalysisResponse> {
    const response = await axios.post(`${API_URL}/api/analysis/intent`, { prompt }, { timeout: 120000 });
    return response.data;
}
