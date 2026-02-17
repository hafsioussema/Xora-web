import axios from 'axios';
import { AnalysisResponse } from '../../types/analysis';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function analyzeIntent(prompt: string): Promise<AnalysisResponse> {
    const token = localStorage.getItem('access_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await axios.post(
        `${API_URL}/api/analysis/intent`,
        { prompt },
        {
            headers,
            timeout: 120000
        }
    );
    return response.data;
}
