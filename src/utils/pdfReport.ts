import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AiAnalysisResult, DatasetProfile } from '../types/analytics';
import { formatBytes } from './csvExport';

export function generateAdvisoryPdfReport(
  profile: DatasetProfile,
  analysis: AiAnalysisResult | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 275) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(title, 14, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(14, y, pageWidth - 14, y);
    y += 6;
  };

  const addParagraph = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, pageWidth - 28);
    ensureSpace(lines.length * 4.5 + 3);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 3;
  };

  // Title Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text('DataMind AI — Analytics Advisory Report', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(
    `Dataset: ${profile.fileName}  |  Generated: ${new Date().toLocaleDateString()}  |  Size: ${formatBytes(profile.fileSizeBytes)}`,
    14,
    24
  );
  y = 42;

  // 1. Dataset Overview
  addSectionHeading('1. Dataset Overview & Structural Summary');
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      [
        'Total Records',
        profile.totalRows.toLocaleString(),
        'Total Variables',
        profile.totalColumns.toString(),
      ],
      [
        'Missing Cells',
        `${profile.quality.totalMissingCells.toLocaleString()} (${profile.quality.totalMissingPct}%)`,
        'Duplicate Rows',
        `${profile.quality.duplicateRowCount.toLocaleString()} (${profile.quality.duplicateRowPct}%)`,
      ],
      [
        'Data Quality Score',
        `${profile.quality.overallScore} / 100`,
        'Detected Domain',
        analysis?.datasetDomain ?? 'Pending AI Analysis',
      ],
      [
        'Column Types',
        `Num: ${profile.typeBreakdown.numerical}, Cat: ${profile.typeBreakdown.categorical}, Date: ${profile.typeBreakdown.date}, Bool: ${profile.typeBreakdown.boolean}, Text: ${profile.typeBreakdown.text}`,
        'Analysis Status',
        analysis ? `Complete (${analysis.dataSufficiency.status})` : 'Statistical Profiling Only',
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

  // 2. Data Profiling
  addSectionHeading('2. Automatic Data Profiling (Variables)');
  autoTable(doc, {
    startY: y,
    head: [['Column', 'Type', 'Missing', 'Unique', 'Summary Stats / Top Value']],
    body: profile.columns.map((c) => {
      let summary = '-';
      if (c.inferredType === 'numerical') {
        summary = `Mean: ${c.mean?.toFixed(2) ?? '-'}, Med: ${c.median?.toFixed(2) ?? '-'}, SD: ${c.stdDev?.toFixed(2) ?? '-'}, Outliers: ${c.outlierCount ?? 0}`;
      } else if (c.inferredType === 'date') {
        summary = `${c.minDate ?? '?'} to ${c.maxDate ?? '?'}`;
      } else if (c.topValues && c.topValues.length > 0) {
        summary = `Top: ${c.topValues[0].value} (${c.topValues[0].pct}%)`;
      } else if (c.avgLength !== undefined) {
        summary = `Avg length: ${c.avgLength} chars`;
      }
      return [
        c.name,
        c.inferredType,
        `${c.missingCount} (${c.missingPct}%)`,
        c.uniqueCount.toString(),
        summary,
      ];
    }),
    theme: 'striped',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

  // 3. Data Quality Assessment
  addSectionHeading('3. Data Quality Assessment & Recommended Preprocessing');
  addParagraph(
    `Dimension Scores — Completeness: ${profile.quality.dimensions.completeness}/100 | Uniqueness: ${profile.quality.dimensions.uniqueness}/100 | Consistency: ${profile.quality.dimensions.consistency}/100 | Outlier Health: ${profile.quality.dimensions.outlierHealth}/100`
  );
  if (profile.quality.issues.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Severity', 'Column', 'Issue Detected', 'Recommended Action']],
      body: profile.quality.issues.slice(0, 15).map((iss) => [
        iss.severity.toUpperCase(),
        iss.column,
        iss.title,
        iss.recommendedActionLabel,
      ]),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
  } else {
    addParagraph('No critical data quality anomalies detected.');
  }

  // 4. Calculated Statistical Tests
  if (profile.statistics.calculatedTests.length > 0) {
    addSectionHeading('4. Statistically Calculated Tests & Correlations');
    autoTable(doc, {
      startY: y,
      head: [['Test', 'Variables', 'Statistic', 'p-value', 'Finding']],
      body: profile.statistics.calculatedTests.slice(0, 10).map((t) => [
        t.testName,
        t.variables.join(', '),
        `${t.statisticLabel} = ${t.statisticValue}`,
        t.pValue !== null ? t.pValue.toFixed(4) : '-',
        t.interpretation,
      ]),
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
  }

  // 5-8. AI Sections (if generated)
  if (analysis) {
    addSectionHeading('5. AI-Identified Analytical Objectives');
    addParagraph(`Data Sufficiency (${analysis.dataSufficiency.status}): ${analysis.dataSufficiency.summary}`);
    autoTable(doc, {
      startY: y,
      head: [['Objective', 'Paradigm', 'Target', 'Input Variables', 'Business Goal']],
      body: analysis.analyticalObjectives.map((obj) => [
        obj.title,
        obj.paradigm,
        obj.targetVariable ?? 'None (Unsupervised)',
        obj.inputVariables.slice(0, 5).join(', '),
        obj.businessGoal,
      ]),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

    addSectionHeading('6. Ranked Machine Learning Algorithm Recommendations');
    addParagraph(
      'Note: Suitability scores reflect analytical compatibility with dataset properties (size, distribution, feature types) rather than trained accuracy percentages.'
    );
    autoTable(doc, {
      startY: y,
      head: [['Objective', 'Rank', 'Algorithm', 'Suitability', 'Evaluation Metrics', 'Rationale']],
      body: analysis.algorithmRecommendations.map((alg) => [
        alg.objectiveTitle,
        `#${alg.rank}`,
        alg.algorithmName,
        `${alg.suitabilityScore}/100`,
        alg.suggestedEvaluationMetrics.join(', '),
        alg.rank === 1 ? alg.whyTopChoice : alg.whyAppropriate,
      ]),
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

    addSectionHeading('7. Recommended Statistical & Analytical Techniques');
    autoTable(doc, {
      startY: y,
      head: [['Technique', 'Category', 'Applicable Columns', 'Why Relevant']],
      body: analysis.statisticalRecommendations.map((st) => [
        st.technique,
        st.category,
        st.applicableColumns.join(', '),
        st.whyRelevantForDataset,
      ]),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

    addSectionHeading('8. Business Insights, Action Plan & Limitations');
    addParagraph(`Executive Summary: ${analysis.businessInsights.executiveSummary}`);
    if (analysis.businessInsights.patternsAndTrends.length > 0) {
      addParagraph(
        `Key Patterns & Trends:\n• ${analysis.businessInsights.patternsAndTrends.join('\n• ')}`
      );
    }
    if (analysis.businessInsights.actionableRecommendations.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [['Priority', 'Actionable Recommendation', 'Expected Business Outcome']],
        body: analysis.businessInsights.actionableRecommendations.map((rec) => [
          rec.priority,
          rec.action,
          rec.expectedOutcome,
        ]),
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
    }
    if (analysis.businessInsights.risksAndLimitations.length > 0) {
      addParagraph(
        `Risks & Analytical Limitations:\n• ${analysis.businessInsights.risksAndLimitations.join('\n• ')}`
      );
    }
  }

  const baseName = profile.fileName.replace(/\.[^.]+$/, '');
  doc.save(`${baseName}_datamind_advisory_report.pdf`);
}
