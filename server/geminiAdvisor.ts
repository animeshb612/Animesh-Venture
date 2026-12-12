import { GoogleGenAI, Type } from '@google/genai';
import type { AiAnalysisResult, ChatMessage, DatasetProfile } from '../src/types/analytics.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        (msg.includes('429') && attempt < maxRetries);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
    }
  }
  throw lastError;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const statusOverride = (err as Error & { statusCode?: number }).statusCode;
  if (statusOverride) return { status: statusOverride, message: rawMsg };

  if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected or lacks permission. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota exceeded. Please wait a moment and try again, or check your quota in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('NOT_FOUND') || rawMsg.includes('404')) {
    return {
      status: 404,
      message: `Requested Gemini model (${GEMINI_MODEL}) is unavailable in this project.`,
    };
  }
  return {
    status: 500,
    message: rawMsg || 'Unexpected error communicating with Gemini API.',
  };
}

function buildCompactProfileContext(profile: DatasetProfile): string {
  const colSummaries = profile.columns.map((c) => {
    const base: Record<string, unknown> = {
      name: c.name,
      type: c.inferredType,
      missingCount: c.missingCount,
      missingPct: c.missingPct,
      uniqueCount: c.uniqueCount,
      cardinalityLevel: c.cardinalityLevel,
      isConstant: c.isConstant,
      isPotentialId: c.isPotentialId,
      inconsistencies: c.inconsistentFormats.map((f) => f.issue),
    };
    if (c.inferredType === 'numerical') {
      base.min = c.min;
      base.max = c.max;
      base.mean = c.mean;
      base.median = c.median;
      base.stdDev = c.stdDev;
      base.skewness = c.skewness;
      base.outlierCount = c.outlierCount;
      base.outlierPct = c.outlierPct;
    } else if (c.inferredType === 'categorical' || c.inferredType === 'boolean') {
      base.topValues = c.topValues?.slice(0, 6);
    } else if (c.inferredType === 'date') {
      base.minDate = c.minDate;
      base.maxDate = c.maxDate;
      base.dateSpanDays = c.dateSpanDays;
    } else {
      base.avgLength = c.avgLength;
      base.sampleValues = c.sampleValues.slice(0, 3);
    }
    return base;
  });

  return JSON.stringify(
    {
      fileName: profile.fileName,
      totalRows: profile.totalRows,
      totalColumns: profile.totalColumns,
      duplicateRowCount: profile.quality.duplicateRowCount,
      duplicateRowPct: profile.quality.duplicateRowPct,
      dataQualityScore: profile.quality.overallScore,
      qualityDimensions: profile.quality.dimensions,
      typeBreakdown: profile.typeBreakdown,
      columns: colSummaries,
      topCorrelations: profile.statistics.topCorrelations.slice(0, 8),
      calculatedStatisticalTests: profile.statistics.calculatedTests.map((t) => ({
        testName: t.testName,
        variables: t.variables,
        statistic: `${t.statisticLabel}=${t.statisticValue}`,
        pValue: t.pValue,
        isSignificantAt05: t.isSignificantAt05,
        interpretation: t.interpretation,
      })),
      sampleRows: profile.previewRows.slice(0, 5),
    },
    null,
    2
  );
}

const analysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    datasetDomain: { type: Type.STRING, description: 'Detected business or scientific domain of the dataset.' },
    dataSufficiency: {
      type: Type.OBJECT,
      properties: {
        status: { type: Type.STRING, description: 'One of: sufficient, limited, insufficient' },
        summary: { type: Type.STRING },
        caveats: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['status', 'summary', 'caveats'],
    },
    hasClearTarget: {
      type: Type.BOOLEAN,
      description: 'True only if one or more columns clearly represent a valid supervised prediction target.',
    },
    businessProblems: { type: Type.ARRAY, items: { type: Type.STRING } },
    potentialTargets: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          column: { type: Type.STRING },
          taskType: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['column', 'taskType', 'rationale'],
      },
    },
    relevantInputVariables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          column: { type: Type.STRING },
          role: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['column', 'role', 'rationale'],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          paradigm: { type: Type.STRING, description: 'One of: supervised, unsupervised, time_series, statistical' },
          targetVariable: { type: Type.STRING, nullable: true },
          inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          businessGoal: { type: Type.STRING },
          feasibilityNote: { type: Type.STRING },
        },
        required: ['id', 'title', 'paradigm', 'inputVariables', 'businessGoal', 'feasibilityNote'],
      },
    },
    algorithmRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveId: { type: Type.STRING },
          objectiveTitle: { type: Type.STRING },
          algorithmName: { type: Type.STRING },
          rank: { type: Type.INTEGER },
          suitabilityScore: { type: Type.INTEGER, description: 'Analytical suitability index 1-100 (NOT trained accuracy).' },
          whyAppropriate: { type: Type.STRING },
          whyTopChoice: { type: Type.STRING },
          requiredPreprocessing: { type: Type.ARRAY, items: { type: Type.STRING } },
          advantages: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          expectedBusinessApplication: { type: Type.STRING },
          alternativeAlgorithms: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedEvaluationMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'objectiveId',
          'objectiveTitle',
          'algorithmName',
          'rank',
          'suitabilityScore',
          'whyAppropriate',
          'whyTopChoice',
          'requiredPreprocessing',
          'advantages',
          'limitations',
          'expectedBusinessApplication',
          'alternativeAlgorithms',
          'suggestedEvaluationMetrics',
        ],
      },
    },
    statisticalRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technique: { type: Type.STRING },
          category: { type: Type.STRING },
          whenToUse: { type: Type.STRING },
          whyRelevantForDataset: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          expectedInsight: { type: Type.STRING },
        },
        required: ['technique', 'category', 'whenToUse', 'whyRelevantForDataset', 'applicableColumns', 'expectedInsight'],
      },
    },
    businessInsights: {
      type: Type.OBJECT,
      properties: {
        executiveSummary: { type: Type.STRING },
        patternsAndTrends: { type: Type.ARRAY, items: { type: Type.STRING } },
        significantRelationships: { type: Type.ARRAY, items: { type: Type.STRING } },
        businessOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
        operationalProblems: { type: Type.ARRAY, items: { type: Type.STRING } },
        actionableRecommendations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              action: { type: Type.STRING },
              linkedFinding: { type: Type.STRING },
              expectedOutcome: { type: Type.STRING },
              priority: { type: Type.STRING, description: 'High, Medium, or Low' },
            },
            required: ['action', 'linkedFinding', 'expectedOutcome', 'priority'],
          },
        },
        risksAndLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'executiveSummary',
        'patternsAndTrends',
        'significantRelationships',
        'businessOpportunities',
        'operationalProblems',
        'actionableRecommendations',
        'risksAndLimitations',
      ],
    },
  },
  required: [
    'datasetDomain',
    'dataSufficiency',
    'hasClearTarget',
    'businessProblems',
    'potentialTargets',
    'relevantInputVariables',
    'analyticalObjectives',
    'algorithmRecommendations',
    'statisticalRecommendations',
    'businessInsights',
  ],
};

export async function generateDynamicAiAnalysis(profile: DatasetProfile): Promise<AiAnalysisResult> {
  const ai = getClient();
  const profileContext = buildCompactProfileContext(profile);

  const systemInstruction = `You are a Principal Data Scientist, ML Architect, and Business Analytics Advisor.
Analyze the provided structured dataset profile and computed statistical findings to generate completely dynamic, dataset-specific recommendations.

STRICT ANALYTICAL RULES:
1. NEVER assume a dataset has a specific schema or target variable. Inspect column names, types, cardinality, and distributions carefully.
2. If NO column is a natural supervised target (for example, customer behavioral attributes without churn/outcome labels, or purely descriptive snapshots), set hasClearTarget = false, potentialTargets = [], and design unsupervised, clustering, dimensionality reduction (PCA/UMAP), anomaly detection, or statistical exploratory objectives instead.
3. Recommend 2 to 4 distinct analytical objectives tailored to THIS dataset.
4. For EACH analytical objective, provide 2 to 3 ranked algorithm recommendations (rank 1, rank 2, rank 3) ordered by suitabilityScore (1-100). Explain specifically in whyTopChoice why rank 1 beats alternatives given THIS dataset's row count (${profile.totalRows}), column mix, skewness, outliers, missingness, or temporal structure.
5. Do NOT restrict yourself to a fixed list—consider tree ensembles (XGBoost, LightGBM, CatBoost, Random Forest), linear/regularized models (Ridge/Lasso, Logistic Regression), clustering (K-Means, GMM, Hierarchical, HDBSCAN/DBSCAN), time-series (Prophet, SARIMAX, Exponential Smoothing, Temporal Fusion), anomaly detection (Isolation Forest, One-Class SVM, Local Outlier Factor), association rules (FP-Growth/Apriori), PCA, Survival Analysis, or Neural/Tabular architectures when genuinely justified by data scale and structure.
6. NEVER fabricate model accuracy percentages or claim any algorithm has been trained or tested. Clearly note suitabilityScore is an analytical design suitability score, not empirical accuracy.
7. If sample size is small (e.g., < 50 rows or < 200 rows for complex neural/deep models), explicitly warn against high-variance complex models and set dataSufficiency accordingly.
8. Only cite column names, correlations, p-values, and statistics that actually appear in the provided profile JSON.
9. Provide 4 to 6 relevant statistical & analytical techniques tailored to the columns present.
10. Connect technical findings directly to practical, realistic business insights and actionable recommendations without fabricating guaranteed financial numbers.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Analyze this dataset profile and produce a complete structured JSON advisory report:\n\n${profileContext}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: analysisResponseSchema,
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini API returned an empty response during analysis.');
  }

  let parsed: Omit<AiAnalysisResult, 'generatedAt' | 'modelUsed'>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Failed to parse structured JSON response from Gemini API.');
  }

  // Validate critical sections
  if (
    !Array.isArray(parsed.analyticalObjectives) ||
    parsed.analyticalObjectives.length === 0 ||
    !Array.isArray(parsed.algorithmRecommendations) ||
    parsed.algorithmRecommendations.length === 0 ||
    !parsed.businessInsights
  ) {
    throw new Error('Gemini API returned an incomplete analysis structure. Please retry.');
  }

  // Normalize suitability scores & paradigms safely
  const validParadigms = new Set(['supervised', 'unsupervised', 'time_series', 'statistical']);
  const objectives = parsed.analyticalObjectives.map((obj, idx) => ({
    ...obj,
    id: obj.id || `obj_${idx + 1}`,
    paradigm: (validParadigms.has(obj.paradigm) ? obj.paradigm : 'statistical') as
      | 'supervised'
      | 'unsupervised'
      | 'time_series'
      | 'statistical',
    targetVariable: obj.targetVariable ?? null,
    inputVariables: Array.isArray(obj.inputVariables) ? obj.inputVariables : [],
  }));

  const algos = parsed.algorithmRecommendations.map((rec) => ({
    ...rec,
    rank: Math.max(1, Number(rec.rank) || 1),
    suitabilityScore: Math.max(1, Math.min(99, Math.round(Number(rec.suitabilityScore) || 75))),
    requiredPreprocessing: Array.isArray(rec.requiredPreprocessing) ? rec.requiredPreprocessing : [],
    advantages: Array.isArray(rec.advantages) ? rec.advantages : [],
    limitations: Array.isArray(rec.limitations) ? rec.limitations : [],
    alternativeAlgorithms: Array.isArray(rec.alternativeAlgorithms) ? rec.alternativeAlgorithms : [],
    suggestedEvaluationMetrics: Array.isArray(rec.suggestedEvaluationMetrics)
      ? rec.suggestedEvaluationMetrics
      : [],
  }));

  return {
    ...parsed,
    analyticalObjectives: objectives,
    algorithmRecommendations: algos,
    generatedAt: new Date().toISOString(),
    modelUsed: GEMINI_MODEL,
  };
}

export async function chatWithDatasetAdvisor(
  profile: DatasetProfile,
  aiAnalysis: AiAnalysisResult | null,
  history: ChatMessage[],
  userQuestion: string
): Promise<string> {
  const ai = getClient();
  const profileContext = buildCompactProfileContext(profile);
  const analysisSummary = aiAnalysis
    ? JSON.stringify(
        {
          datasetDomain: aiAnalysis.datasetDomain,
          dataSufficiency: aiAnalysis.dataSufficiency,
          hasClearTarget: aiAnalysis.hasClearTarget,
          potentialTargets: aiAnalysis.potentialTargets,
          analyticalObjectives: aiAnalysis.analyticalObjectives,
          topAlgorithms: aiAnalysis.algorithmRecommendations
            .filter((a) => a.rank <= 2)
            .map((a) => ({
              objectiveTitle: a.objectiveTitle,
              algorithmName: a.algorithmName,
              rank: a.rank,
              suitabilityScore: a.suitabilityScore,
              whyTopChoice: a.whyTopChoice,
            })),
          businessInsights: aiAnalysis.businessInsights,
        },
        null,
        2
      )
    : 'AI strategic analysis has not been run yet; rely on the computed dataset profile and statistical calculations.';

  const systemInstruction = `You are DataMind AI, an expert Data Scientist and Business Analytics Advisor.
You are answering questions about the currently uploaded dataset: "${profile.fileName}" (${profile.totalRows} rows, ${profile.totalColumns} columns).

STRICT GROUNDING RULES:
- Base every claim strictly on the computed dataset profile, statistical tests, and AI analysis summary provided below.
- Do NOT invent column names, row values, correlations, p-values, or business metrics that are not present in the context.
- If the user asks about something that cannot be determined from the uploaded dataset, explicitly state what is missing or cannot be verified from the current columns.
- Distinguish clearly between statistically calculated metrics (means, correlations, p-values, outlier counts) and AI methodological recommendations.
- Never claim an ML model has been trained or report fabricated accuracy percentages.
- Keep responses concise, structured, and directly actionable.

DATASET PROFILE & COMPUTED STATISTICS:
${profileContext}

AI ANALYSIS CONTEXT:
${analysisSummary}`;

  const recentTranscript = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Advisor'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = recentTranscript
    ? `Conversation so far:\n${recentTranscript}\n\nUser: ${userQuestion}`
    : userQuestion;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: fullPrompt,
      config: {
        systemInstruction,
      },
    })
  );

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Gemini API returned an empty chat response.');
  }
  return text;
}
