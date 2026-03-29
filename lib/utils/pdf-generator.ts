/**
 * PDF Generator for Workflow Analysis Reports
 * Generates a downloadable PDF with analysis results using HTML print functionality
 */

interface AnalysisResult {
  overallScore?: number;
  totalRecommendations?: number;
  summary?: string;
  scores?: {
    overall?: number;
    security?: number;
    performance?: number;
    cost?: number;
    errorHandling?: number;
    efficiency?: number;
  };
  vulnerabilitySummary?: {
    high?: number;
    medium?: number;
    low?: number;
    byCategory?: Record<string, number>;
    topRisks?: Array<{
      id?: string;
      category?: string;
      title?: string;
      impact?: string;
      impactScore?: number;
    }>;
  };
  categories?: {
    [key: string]: {
      score?: number;
      count?: number;
      recommendations?: any[];
    };
  };
  recommendations?: any[];
}

export async function generateWorkflowAnalysisPDF(
  analysis: AnalysisResult,
  workflowName: string
): Promise<void> {
  const timestamp = new Date().toLocaleString();
  
  // Create HTML content for PDF
  const htmlContent = generatePDFHTML(analysis, workflowName, timestamp);
  
  // Create a blob from the HTML
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  
  // Create a temporary URL and window
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, '_blank');
  
  if (printWindow) {
    // Wait for the window to load, then trigger print dialog
    printWindow.onload = () => {
      printWindow.focus();
      // Delay print to ensure all content is loaded
      setTimeout(() => {
        printWindow.print();
        // Close window after printing dialog
        setTimeout(() => {
          printWindow.close();
          URL.revokeObjectURL(url);
        }, 1000);
      }, 500);
    };
  } else {
    throw new Error('Failed to open print window');
  }
}

function generatePDFHTML(
  analysis: AnalysisResult,
  workflowName: string,
  timestamp: string
): string {
  const summary = analysis.summary || 'Automated vulnerability analysis completed. Review prioritized findings and mitigation guidance below.';

  const computedScores = {
    overall: analysis.scores?.overall ?? analysis.overallScore ?? 0,
    security: analysis.scores?.security ?? 0,
    performance: analysis.scores?.performance ?? 0,
    cost: analysis.scores?.cost ?? 0,
    errorHandling: analysis.scores?.errorHandling ?? 0,
    efficiency: analysis.scores?.efficiency ?? 0,
  };

  const severity = {
    high: analysis.vulnerabilitySummary?.high ?? 0,
    medium: analysis.vulnerabilitySummary?.medium ?? 0,
    low: analysis.vulnerabilitySummary?.low ?? 0,
  };

  const byCategory = analysis.vulnerabilitySummary?.byCategory || {};

  const categoryScores = Object.entries(analysis.categories || {})
    .map(([category, data]: [string, any]) => ({
      category,
      score: data.score || 0,
      count: data.count || 0,
    }))
    .sort((a, b) => b.score - a.score);

  const topRisks = (analysis.vulnerabilitySummary?.topRisks || []).map((risk: any, index: number) => `
    <tr>
      <td>${index + 1}</td>
      <td>${risk.impact || 'Medium'}</td>
      <td>${risk.category || 'general'}</td>
      <td>${risk.title || 'Risk item'}</td>
      <td>${typeof risk.impactScore === 'number' ? `${risk.impactScore}/10` : '-'}</td>
    </tr>
  `).join('');

  const prioritizedActions = (analysis.recommendations || [])
    .slice()
    .sort((a: any, b: any) => {
      const order: Record<string, number> = { High: 3, Medium: 2, Low: 1 };
      const impactDelta = (order[b.impact || 'Low'] || 1) - (order[a.impact || 'Low'] || 1);
      if (impactDelta !== 0) return impactDelta;
      return (b.impactScore || 0) - (a.impactScore || 0);
    })
    .slice(0, 8)
    .map((rec: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${rec.category || 'general'}</td>
        <td>${rec.title || 'Recommendation'}</td>
        <td>${rec.impact || 'Medium'}</td>
        <td>${rec.effort || 'Medium'}</td>
      </tr>
    `)
    .join('');

  const recommendationsHTML = (analysis.recommendations || [])
    .map((rec: any, index: number) => `
      <div class="recommendation-card">
        <div class="recommendation-header">
          <strong>${index + 1}. ${rec.title || 'Recommendation'}</strong>
          <span class="recommendation-pill">Impact: ${rec.impactScore || 0}/10</span>
        </div>
        <p class="recommendation-description">${rec.description || ''}</p>
        <div class="recommendation-meta">
          <span>Category: ${rec.category || 'General'}</span>
          <span>Effort: ${rec.effort || 'Medium'}</span>
          ${rec.estimatedSavings ? `<span>Savings: ${rec.estimatedSavings}</span>` : ''}
        </div>
      </div>
    `)
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Workflow Analysis Report - ${workflowName}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #0f172a;
          background: #f8fafc;
          line-height: 1.6;
          padding: 40px;
        }
        
        @media print {
          body {
            padding: 0;
          }
        }
        
        .header {
          margin-bottom: 28px;
          border: 1px solid #cbd5e1;
          border-radius: 14px;
          padding: 20px 22px;
          background: linear-gradient(135deg, #062748 0%, #0c4a6e 55%, #155e75 100%);
          color: #ecfeff;
        }
        
        .header h1 {
          font-size: 26px;
          margin-bottom: 6px;
          color: #ecfeff;
        }
        
        .header p {
          color: #cffafe;
          font-size: 13px;
        }

        .summary-text {
          margin-top: 12px;
          font-size: 13px;
          color: #e0f2fe;
          line-height: 1.55;
        }
        
        .summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-bottom: 24px;
        }
        
        .summary-card {
          padding: 20px;
          border-radius: 12px;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          color: #f8fafc;
          border: 1px solid #334155;
        }
        
        .summary-card.secondary {
          background: linear-gradient(135deg, #164e63 0%, #0f766e 100%);
        }
        
        .summary-card.tertiary {
          background: linear-gradient(135deg, #3f6212 0%, #4d7c0f 100%);
        }
        
        .summary-card-value {
          font-size: 32px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        
        .summary-card-label {
          font-size: 12px;
          opacity: 0.95;
        }

        .severity-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-bottom: 20px;
        }

        .severity-card {
          border-radius: 10px;
          padding: 12px 14px;
          color: #fff;
          font-weight: 700;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
        }

        .severity-card.high { background: linear-gradient(135deg, #7f1d1d 0%, #b91c1c 100%); }
        .severity-card.medium { background: linear-gradient(135deg, #78350f 0%, #d97706 100%); }
        .severity-card.low { background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%); }

        .section {
          margin-bottom: 28px;
          border: 1px solid #dbe4ef;
          border-radius: 12px;
          background: #ffffff;
          padding: 18px;
        }
        
        .categories {
          margin-bottom: 0;
        }
        
        h2 {
          font-size: 18px;
          margin-bottom: 15px;
          color: #0b3a56;
        }
        
        .category-list {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        
        .category-item {
          padding: 12px;
          border-radius: 6px;
          background: #f8fafc;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #dbe4ef;
        }
        
        .category-item strong {
          color: #1e293b;
        }
        
        .category-score {
          background: #3b82f6;
          color: white;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: bold;
        }
        
        .recommendations {
          margin-top: 0;
        }
        
        .recommendation-card {
          margin-bottom: 16px;
          padding: 14px;
          border-left: 4px solid #0ea5e9;
          background: #f8fafc;
          border-radius: 8px;
          border-top: 1px solid #e2e8f0;
          border-right: 1px solid #e2e8f0;
          border-bottom: 1px solid #e2e8f0;
        }

        .recommendation-header {
          display: flex;
          justify-content: space-between;
          margin-bottom: 8px;
          gap: 12px;
        }

        .recommendation-pill {
          font-size: 12px;
          color: #0c4a6e;
          background: #e0f2fe;
          border: 1px solid #bae6fd;
          padding: 3px 8px;
          border-radius: 999px;
          white-space: nowrap;
        }

        .recommendation-description {
          margin: 8px 0;
          color: #334155;
          font-size: 13px;
        }

        .recommendation-meta {
          display: flex;
          gap: 12px;
          font-size: 11px;
          color: #475569;
          margin-top: 8px;
          flex-wrap: wrap;
        }

        .table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          margin-top: 10px;
        }

        .table th,
        .table td {
          border: 1px solid #dbe4ef;
          padding: 8px;
          text-align: left;
          vertical-align: top;
        }

        .table th {
          background: #eff6ff;
          color: #1e3a8a;
          font-weight: 700;
        }
        
        .page-break {
          page-break-before: always;
          margin-top: 40px;
        }
        
        @media print {
          .summary {
            grid-template-columns: repeat(3, 1fr);
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Workflow Vulnerability Analysis Report</h1>
        <p><strong>${workflowName}</strong></p>
        <p style="margin-top: 10px; font-size: 12px;">Generated on ${timestamp}</p>
        <p class="summary-text">${summary}</p>
      </div>
      
      <div class="summary">
        <div class="summary-card">
          <div class="summary-card-value">${Number(computedScores.overall || 0).toFixed(1)}/10</div>
          <div class="summary-card-label">Overall Score</div>
        </div>
        <div class="summary-card secondary">
          <div class="summary-card-value">${analysis.totalRecommendations || analysis.recommendations?.length || 0}</div>
          <div class="summary-card-label">Detected Findings</div>
        </div>
        <div class="summary-card tertiary">
          <div class="summary-card-value">${(analysis.vulnerabilitySummary?.topRisks || []).length}</div>
          <div class="summary-card-label">Top Prioritized Risks</div>
        </div>
      </div>

      <div class="severity-row">
        <div class="severity-card high"><span>High Severity</span><span>${severity.high}</span></div>
        <div class="severity-card medium"><span>Medium Severity</span><span>${severity.medium}</span></div>
        <div class="severity-card low"><span>Low Severity</span><span>${severity.low}</span></div>
      </div>
      
      <div class="section categories">
        <h2>Category Scores</h2>
        <div class="category-list">
          ${categoryScores
            .map(
              (cat) => `
            <div class="category-item">
              <strong>${cat.category}</strong>
              <span class="category-score">${cat.score.toFixed(1)}/10 (${cat.count} recs)</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="section">
        <h2>Vulnerability Distribution by Category</h2>
        <div class="category-list">
          ${Object.entries(byCategory)
            .map(([category, count]) => `
              <div class="category-item">
                <strong>${category}</strong>
                <span class="category-score">${count}</span>
              </div>
            `)
            .join('')}
        </div>
      </div>

      ${topRisks ? `
        <div class="section">
          <h2>Top Risk Items</h2>
          <table class="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Severity</th>
                <th>Category</th>
                <th>Risk</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              ${topRisks}
            </tbody>
          </table>
        </div>
      ` : ''}

      ${prioritizedActions ? `
        <div class="section">
          <h2>Prioritized Mitigation Actions</h2>
          <table class="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Category</th>
                <th>Action</th>
                <th>Impact</th>
                <th>Effort</th>
              </tr>
            </thead>
            <tbody>
              ${prioritizedActions}
            </tbody>
          </table>
        </div>
      ` : ''}
      
      ${recommendationsHTML ? `
        <div class="section recommendations page-break">
          <h2>Detailed Findings</h2>
          ${recommendationsHTML}
        </div>
      ` : ''}
    </body>
    </html>
  `;
}
