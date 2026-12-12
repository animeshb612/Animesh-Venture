export type ColumnDataType = 'numerical' | 'categorical' | 'date' | 'boolean' | 'text';

export type CardinalityLevel = 'constant' | 'low' | 'medium' | 'high' | 'unique_id';

export interface HistogramBin {
  bin: string;
  count: number;
  rangeStart: number;
  rangeEnd: number;
}

export interface CategoryFrequency {
  value: string;
  count: number;
  pct: number;
}

export interface FormatInconsistency {
  issue: string;
  examples: string[];
  affectedCount: number;
}

export interface ColumnProfile {
  name: string;
  inferredType: ColumnDataType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  cardinalityRatio: number;
  cardinalityLevel: CardinalityLevel;
  isConstant: boolean;
  isPotentialId: boolean;
  irrelevantReason: string | null;
  inconsistentFormats: FormatInconsistency[];
  sampleValues: string[];
  // Numerical stats
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  mode?: string | number | null;
  stdDev?: number;
  variance?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  skewness?: number;
  outlierCount?: number;
  outlierPct?: number;
  outlierLowerBound?: number;
  outlierUpperBound?: number;
  sampleOutliers?: number[];
  histogram?: HistogramBin[];
  // Categorical / Boolean stats
  topValues?: CategoryFrequency[];
  // Date stats
  minDate?: string;
  maxDate?: string;
  dateSpanDays?: number;
  timeSeriesDistribution?: { period: string; count: number }[];
  // Text stats
  avgLength?: number;
  minLength?: number;
  maxLength?: number;
}

export type QualitySeverity = 'high' | 'medium' | 'low';

export type QualityCategory =
  | 'missing_values'
  | 'duplicates'
  | 'outliers'
  | 'type_mismatch'
  | 'inconsistent_format'
  | 'constant_or_id';

export type PreprocessingActionType =
  | 'impute_mean'
  | 'impute_median'
  | 'impute_mode'
  | 'drop_duplicates'
  | 'cap_outliers_iqr'
  | 'standardize_zscore'
  | 'normalize_minmax'
  | 'one_hot_encode'
  | 'parse_dates'
  | 'normalize_text_case'
  | 'drop_column';

export interface QualityIssue {
  id: string;
  severity: QualitySeverity;
  category: QualityCategory;
  column: string;
  title: string;
  description: string;
  affectedCount: number;
  affectedPct: number;
  recommendedAction: PreprocessingActionType;
  recommendedActionLabel: string;
  preprocessingRationale: string;
}

export interface DataQualityReport {
  overallScore: number;
  dimensions: {
    completeness: number;
    uniqueness: number;
    consistency: number;
    outlierHealth: number;
  };
  totalMissingCells: number;
  totalMissingPct: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  columnsWithMissing: number;
  columnsWithOutliers: number;
  constantOrIdColumns: string[];
  issues: QualityIssue[];
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
  strength: 'strong' | 'moderate' | 'weak';
  direction: 'positive' | 'negative';
  sampleSize: number;
}

export interface CalculatedStatisticalTest {
  id: string;
  testType: 'welch_t_test' | 'one_way_anova' | 'chi_square' | 'linear_regression';
  testName: string;
  variables: string[];
  statisticLabel: string;
  statisticValue: number;
  pValue: number | null;
  effectSizeLabel?: string;
  effectSizeValue?: number;
  degreesOfFreedom?: string;
  isSignificantAt05: boolean | null;
  interpretation: string;
  groupSummaries?: { group: string; count: number; mean?: number; stdDev?: number }[];
}

export interface ComputedStatistics {
  numericColumns: string[];
  correlationMatrix: number[][];
  topCorrelations: CorrelationPair[];
  calculatedTests: CalculatedStatisticalTest[];
}

export interface DatasetProfile {
  datasetId: string;
  fileName: string;
  fileSizeBytes: number;
  fileType: 'csv' | 'xls' | 'xlsx' | 'sample';
  uploadedAt: string;
  totalRows: number;
  totalColumns: number;
  wasSampledForProfiling: boolean;
  profiledRowsCount: number;
  typeBreakdown: Record<ColumnDataType, number>;
  columns: ColumnProfile[];
  quality: DataQualityReport;
  statistics: ComputedStatistics;
  previewRows: Record<string, string | number | boolean | null>[];
}

export interface PreprocessingStepInput {
  issueId: string;
  column: string;
  action: PreprocessingActionType;
}

export interface CleanedDatasetSummary {
  appliedSteps: PreprocessingStepInput[];
  originalRows: number;
  cleanedRows: number;
  originalColumns: number;
  cleanedColumns: number;
  remainingMissingCells: number;
  remainingDuplicates: number;
  previewRows: Record<string, string | number | boolean | null>[];
  columnNames: string[];
  csvContent: string;
}

// Gemini Dynamic AI Analysis Types

export interface PotentialTarget {
  column: string;
  taskType: string;
  rationale: string;
}

export interface RelevantInputVariable {
  column: string;
  role: string;
  rationale: string;
}

export interface AnalyticalObjective {
  id: string;
  title: string;
  paradigm: 'supervised' | 'unsupervised' | 'time_series' | 'statistical';
  targetVariable: string | null;
  inputVariables: string[];
  businessGoal: string;
  feasibilityNote: string;
}

export interface AlgorithmRecommendation {
  objectiveId: string;
  objectiveTitle: string;
  algorithmName: string;
  rank: number;
  suitabilityScore: number;
  whyAppropriate: string;
  whyTopChoice: string;
  requiredPreprocessing: string[];
  advantages: string[];
  limitations: string[];
  expectedBusinessApplication: string;
  alternativeAlgorithms: string[];
  suggestedEvaluationMetrics: string[];
}

export interface StatisticalRecommendation {
  technique: string;
  category: string;
  whenToUse: string;
  whyRelevantForDataset: string;
  applicableColumns: string[];
  expectedInsight: string;
}

export interface ActionableRecommendation {
  action: string;
  linkedFinding: string;
  expectedOutcome: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface BusinessInsights {
  executiveSummary: string;
  patternsAndTrends: string[];
  significantRelationships: string[];
  businessOpportunities: string[];
  operationalProblems: string[];
  actionableRecommendations: ActionableRecommendation[];
  risksAndLimitations: string[];
}

export interface AiAnalysisResult {
  generatedAt: string;
  modelUsed: string;
  datasetDomain: string;
  dataSufficiency: {
    status: 'sufficient' | 'limited' | 'insufficient';
    summary: string;
    caveats: string[];
  };
  hasClearTarget: boolean;
  businessProblems: string[];
  potentialTargets: PotentialTarget[];
  relevantInputVariables: RelevantInputVariable[];
  analyticalObjectives: AnalyticalObjective[];
  algorithmRecommendations: AlgorithmRecommendation[];
  statisticalRecommendations: StatisticalRecommendation[];
  businessInsights: BusinessInsights;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface SampleDatasetInfo {
  id: string;
  name: string;
  domain: string;
  description: string;
  rowsCount: number;
  columnsCount: number;
  analyticalFocus: string;
}

export type NavigationSection =
  | 'dashboard'
  | 'upload'
  | 'profiling'
  | 'quality'
  | 'ai-analysis'
  | 'algorithms'
  | 'statistics'
  | 'insights'
  | 'assistant'
  | 'reports';
