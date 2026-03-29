/**
 * PDF Generator for Workflow Analysis Reports
 * Generates a downloadable PDF with analysis results using HTML print functionality
 */

interface AnalysisResult {
  overallScore?: number;
  totalRecommendations?: number;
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
  const categoryScores = Object.entries(analysis.categories || {})
    .map(([category, data]: [string, any]) => ({
      category,
      score: data.score || 0,
      count: data.count || 0,
    }))
    .sort((a, b) => b.score - a.score);

  const recommendationsHTML = (analysis.recommendations || [])
    .map((rec: any, index: number) => `
      <div style="margin-bottom: 20px; padding: 12px; border-left: 4px solid #3b82f6; background-color: #f8fafc;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <strong>${index + 1}. ${rec.title || 'Recommendation'}</strong>
          <span style="font-size: 12px; color: #666;">Impact: ${rec.impactScore || 0}/10</span>
        </div>
        <p style="margin: 8px 0; color: #555; font-size: 13px;">${rec.description || ''}</p>
        <div style="display: flex; gap: 12px; font-size: 11px; color: #777; margin-top: 8px;">
          <span>Category: ${rec.category || 'General'}</span>
          <span>Effort: ${rec.effortLevel || 'Medium'}</span>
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
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #1a1a1a;
          background: white;
          line-height: 1.6;
          padding: 40px;
        }
        
        @media print {
          body {
            padding: 0;
          }
        }
        
        .header {
          text-align: center;
          margin-bottom: 40px;
          border-bottom: 2px solid #e5e7eb;
          padding-bottom: 20px;
        }
        
        .header h1 {
          font-size: 28px;
          margin-bottom: 10px;
          color: #0f172a;
        }
        
        .header p {
          color: #666;
          font-size: 13px;
        }
        
        .summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-bottom: 40px;
        }
        
        .summary-card {
          padding: 20px;
          border-radius: 8px;
          background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%);
          color: white;
        }
        
        .summary-card.secondary {
          background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%);
        }
        
        .summary-card.tertiary {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        }
        
        .summary-card-value {
          font-size: 32px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        
        .summary-card-label {
          font-size: 12px;
          opacity: 0.9;
        }
        
        .categories {
          margin-bottom: 40px;
        }
        
        .categories h2 {
          font-size: 18px;
          margin-bottom: 15px;
          color: #0f172a;
        }
        
        .category-list {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        
        .category-item {
          padding: 12px;
          border-radius: 6px;
          background: #f1f5f9;
          display: flex;
          justify-content: space-between;
          align-items: center;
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
          margin-top: 40px;
        }
        
        .recommendations h2 {
          font-size: 18px;
          margin-bottom: 15px;
          color: #0f172a;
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
        <h1>Workflow Analysis Report</h1>
        <p><strong>${workflowName}</strong></p>
        <p style="margin-top: 10px; font-size: 12px;">Generated on ${timestamp}</p>
      </div>
      
      <div class="summary">
        <div class="summary-card">
          <div class="summary-card-value">${analysis.overallScore?.toFixed(1) || 'N/A'}/10</div>
          <div class="summary-card-label">Overall Score</div>
        </div>
        <div class="summary-card secondary">
          <div class="summary-card-value">${analysis.totalRecommendations || 0}</div>
          <div class="summary-card-label">Total Recommendations</div>
        </div>
        <div class="summary-card tertiary">
          <div class="summary-card-value">${categoryScores.length}</div>
          <div class="summary-card-label">Categories Analyzed</div>
        </div>
      </div>
      
      <div class="categories">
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
      
      ${recommendationsHTML ? `
        <div class="recommendations">
          <h2>Detailed Recommendations</h2>
          ${recommendationsHTML}
        </div>
      ` : ''}
    </body>
    </html>
  `;
}
