import crypto from 'crypto';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CardinalityLevel,
  CleanedDatasetSummary,
  ColumnDataType,
  ColumnProfile,
  DataQualityReport,
  DatasetProfile,
  FormatInconsistency,
  HistogramBin,
  PreprocessingStepInput,
  QualityIssue,
} from '../src/types/analytics.ts';
import { computeStatistics } from './statistics.ts';

export interface StoredDataset {
  profile: DatasetProfile;
  headers: string[];
  rawRows: Record<string, string>[];
}

// In-memory store for uploaded datasets (bounded LRU-style map, max 12 active datasets)
const datasetStore = new Map<string, StoredDataset>();

export function getStoredDataset(datasetId: string): StoredDataset | undefined {
  return datasetStore.get(datasetId);
}

export function removeStoredDataset(datasetId: string): void {
  datasetStore.delete(datasetId);
}

function saveStoredDataset(id: string, entry: StoredDataset): void {
  if (datasetStore.size >= 12) {
    const oldestKey = datasetStore.keys().next().value;
    if (oldestKey) datasetStore.delete(oldestKey);
  }
  datasetStore.set(id, entry);
}

const MISSING_TOKENS = new Set(['', 'null', 'na', 'n/a', 'nan', 'none', 'nil', 'undefined', '-', '--']);

function isMissing(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  const s = String(val).trim().toLowerCase();
  return MISSING_TOKENS.has(s);
}

function parseNumericToken(raw: string): { valid: boolean; value: number; hadFormatting: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, value: NaN, hadFormatting: false };
  const hadFormatting = /[$€£¥,%]/.test(trimmed);
  const cleaned = trimmed.replace(/[$€£¥,\s]/g, '').replace(/%$/, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(cleaned)) {
    return { valid: false, value: NaN, hadFormatting };
  }
  const num = Number(cleaned);
  return { valid: Number.isFinite(num), value: num, hadFormatting };
}

function detectDateFormat(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}(T|\s|$)/.test(s)) return 'ISO (YYYY-MM-DD)';
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}(\s|$)/.test(s)) return 'Slash (MM/DD/YYYY)';
  if (/^\d{1,2}-\d{1,2}-\d{2,4}(\s|$)/.test(s)) return 'Dash (DD-MM-YYYY)';
  if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(s)) return 'Month Name';
  if (/^\d{1,2}-[A-Za-z]{3}-\d{2,4}$/.test(s)) return 'Day-Mon-Year';
  return null;
}

function parseDateToken(raw: string): { valid: boolean; timestamp: number; format: string | null } {
  const s = raw.trim();
  // Do not treat pure numbers like "2024" or "120" as dates
  if (/^[-+]?\d+(\.\d+)?$/.test(s)) {
    return { valid: false, timestamp: NaN, format: null };
  }
  const fmt = detectDateFormat(s);
  if (!fmt) return { valid: false, timestamp: NaN, format: null };
  const ts = Date.parse(s);
  if (!Number.isFinite(ts)) return { valid: false, timestamp: NaN, format: fmt };
  return { valid: true, timestamp: ts, format: fmt };
}

const BOOL_TRUE = new Set(['true', 'yes', 'y', '1', 'on']);
const BOOL_FALSE = new Set(['false', 'no', 'n', '0', 'off']);

function isBooleanToken(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  return BOOL_TRUE.has(s) || BOOL_FALSE.has(s);
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function buildHistogram(sorted: number[], binsCount = 10): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) {
    return [{ bin: `${min.toFixed(2)}`, count: sorted.length, rangeStart: min, rangeEnd: max }];
  }
  const step = (max - min) / binsCount;
  const counts = new Array(binsCount).fill(0);
  for (const v of sorted) {
    let idx = Math.floor((v - min) / step);
    if (idx >= binsCount) idx = binsCount - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }
  const fmt = (n: number) => (Math.abs(n) >= 1000 ? Math.round(n).toLocaleString() : Number(n.toFixed(1)).toString());
  return counts.map((count, i) => {
    const start = min + i * step;
    const end = start + step;
    return {
      bin: `${fmt(start)}–${fmt(end)}`,
      count,
      rangeStart: Number(start.toFixed(3)),
      rangeEnd: Number(end.toFixed(3)),
    };
  });
}

export function parseUploadedBuffer(
  buffer: Buffer,
  fileName: string
): { headers: string[]; rows: Record<string, string>[]; fileType: 'csv' | 'xls' | 'xlsx' } {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) {
    const text = buffer.toString('utf8');
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
    });
    if (parsed.errors.length > 0 && (!parsed.data || parsed.data.length === 0)) {
      throw new Error(`CSV parsing failed: ${parsed.errors[0].message}`);
    }
    const headers = (parsed.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
    if (headers.length === 0) {
      throw new Error('No column headers detected in the CSV file.');
    }
    const rows = parsed.data.map((row) => {
      const cleanRow: Record<string, string> = {};
      for (const h of headers) {
        const val = row[h];
        cleanRow[h] = val === undefined || val === null ? '' : String(val);
      }
      return cleanRow;
    });
    return { headers, rows, fileType: 'csv' };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel workbook contains no worksheets.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      raw: false,
      defval: '',
    });
    if (jsonRows.length === 0) {
      throw new Error('The first worksheet in the Excel file is empty.');
    }
    const headers = Object.keys(jsonRows[0]).map((h) => h.trim()).filter(Boolean);
    if (headers.length === 0) {
      throw new Error('No column headers found in the Excel worksheet.');
    }
    const rows = jsonRows.map((row) => {
      const cleanRow: Record<string, string> = {};
      for (const h of headers) {
        const val = row[h];
        cleanRow[h] = val === undefined || val === null ? '' : String(val);
      }
      return cleanRow;
    });
    return { headers, rows, fileType: lower.endsWith('.xls') ? 'xls' : 'xlsx' };
  }

  throw new Error('Unsupported file format. Please upload a .csv, .xls, or .xlsx file.');
}

export function profileDataset(
  headers: string[],
  rawRows: Record<string, string>[],
  fileName: string,
  fileSizeBytes: number,
  fileType: 'csv' | 'xls' | 'xlsx' | 'sample'
): DatasetProfile {
  if (rawRows.length === 0 || headers.length === 0) {
    throw new Error('Dataset contains no rows or columns to analyze.');
  }

  const MAX_PROFILE_ROWS = 50000;
  const wasSampledForProfiling = rawRows.length > MAX_PROFILE_ROWS;
  const rowsToProfile = wasSampledForProfiling ? rawRows.slice(0, MAX_PROFILE_ROWS) : rawRows;
  const totalRows = rawRows.length;
  const profiledRowsCount = rowsToProfile.length;

  // Duplicate detection on full dataset (up to 100k rows safely)
  const seenRowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rawRows) {
    const sig = headers.map((h) => (row[h] ?? '').trim()).join('\u0001');
    if (seenRowHashes.has(sig)) {
      duplicateRowCount++;
    } else {
      seenRowHashes.add(sig);
    }
  }
  const duplicateRowPct = Number(((duplicateRowCount / totalRows) * 100).toFixed(2));

  const columns: ColumnProfile[] = [];
  const numericMaps: Record<string, (number | null)[]> = {};
  const stringMaps: Record<string, (string | null)[]> = {};
  const typeBreakdown: Record<ColumnDataType, number> = {
    numerical: 0,
    categorical: 0,
    date: 0,
    boolean: 0,
    text: 0,
  };
  const qualityIssues: QualityIssue[] = [];

  if (duplicateRowCount > 0) {
    qualityIssues.push({
      id: 'issue_duplicates',
      severity: duplicateRowPct > 5 ? 'high' : 'medium',
      category: 'duplicates',
      column: 'Dataset (All Columns)',
      title: `${duplicateRowCount.toLocaleString()} exact duplicate records`,
      description: `${duplicateRowCount.toLocaleString()} rows (${duplicateRowPct}%) are identical across all columns and can bias statistical means and ML training splits.`,
      affectedCount: duplicateRowCount,
      affectedPct: duplicateRowPct,
      recommendedAction: 'drop_duplicates',
      recommendedActionLabel: 'Remove duplicate rows',
      preprocessingRationale: 'Prevents data leakage between train/test splits and removes artificial weighting.',
    });
  }

  for (const col of headers) {
    const rawValues = rowsToProfile.map((r) => r[col] ?? '');
    let missingCount = 0;
    const nonNullStrings: string[] = [];

    for (const v of rawValues) {
      if (isMissing(v)) {
        missingCount++;
      } else {
        nonNullStrings.push(v.trim());
      }
    }

    const nonNullCount = nonNullStrings.length;
    const missingPct = Number(((missingCount / profiledRowsCount) * 100).toFixed(2));

    // Unique values & case/whitespace inconsistency check
    const exactUnique = new Set(nonNullStrings);
    const normalizedUnique = new Set(nonNullStrings.map((s) => s.toLowerCase()));
    const uniqueCount = exactUnique.size;
    const cardinalityRatio = nonNullCount > 0 ? Number((uniqueCount / nonNullCount).toFixed(4)) : 0;

    // Infer column type
    let numericHits = 0;
    let formattedNumericHits = 0;
    let dateHits = 0;
    let boolHits = 0;
    const dateFormatCounts = new Map<string, number>();

    for (const s of nonNullStrings) {
      const numCheck = parseNumericToken(s);
      if (numCheck.valid) {
        numericHits++;
        if (numCheck.hadFormatting) formattedNumericHits++;
      }
      const dateCheck = parseDateToken(s);
      if (dateCheck.valid && dateCheck.format) {
        dateHits++;
        dateFormatCounts.set(dateCheck.format, (dateFormatCounts.get(dateCheck.format) ?? 0) + 1);
      }
      if (isBooleanToken(s)) {
        boolHits++;
      }
    }

    let inferredType: ColumnDataType = 'categorical';
    if (nonNullCount === 0) {
      inferredType = 'text';
    } else if (boolHits / nonNullCount >= 0.95 && uniqueCount <= 2) {
      inferredType = 'boolean';
    } else if (numericHits / nonNullCount >= 0.85) {
      inferredType = 'numerical';
    } else if (dateHits / nonNullCount >= 0.8) {
      inferredType = 'date';
    } else {
      const avgLen = nonNullStrings.reduce((s, v) => s + v.length, 0) / nonNullCount;
      if ((uniqueCount > 35 && cardinalityRatio > 0.6) || avgLen > 45) {
        inferredType = 'text';
      } else {
        inferredType = 'categorical';
      }
    }

    // Cardinality & ID detection
    const isConstant = uniqueCount <= 1 && nonNullCount > 0;
    const colLower = col.toLowerCase();
    const looksLikeIdName =
      /(^id$|_id$|id$|^uuid$|^guid$|_code$|_key$|account_no|encounter_id|order_id|employee_id)/i.test(
        colLower
      );
    const isPotentialId =
      !isConstant &&
      nonNullCount >= 10 &&
      ((cardinalityRatio >= 0.96 && (inferredType === 'text' || inferredType === 'categorical' || looksLikeIdName)) ||
        (looksLikeIdName && cardinalityRatio >= 0.85));

    let cardinalityLevel: CardinalityLevel = 'medium';
    if (isConstant) cardinalityLevel = 'constant';
    else if (isPotentialId) cardinalityLevel = 'unique_id';
    else if (uniqueCount <= 10) cardinalityLevel = 'low';
    else if (uniqueCount <= 50) cardinalityLevel = 'medium';
    else cardinalityLevel = 'high';

    const irrelevantReason = isConstant
      ? 'Column contains only a single unique non-null value (zero variance).'
      : isPotentialId
        ? 'High-uniqueness identifier column; carries no generalizable predictive signal.'
        : null;

    // Detect inconsistent formats
    const inconsistentFormats: FormatInconsistency[] = [];
    if (inferredType === 'numerical' && formattedNumericHits > 0) {
      const examples = nonNullStrings.filter((s) => /[$€£¥,%]/.test(s)).slice(0, 3);
      inconsistentFormats.push({
        issue: 'Currency symbols, commas, or percentage signs embedded in numeric column',
        examples,
        affectedCount: formattedNumericHits,
      });
    }
    if (inferredType === 'numerical' && numericHits < nonNullCount) {
      const badExamples = nonNullStrings.filter((s) => !parseNumericToken(s).valid).slice(0, 3);
      inconsistentFormats.push({
        issue: 'Non-numeric text entries mixed inside numerical column',
        examples: badExamples,
        affectedCount: nonNullCount - numericHits,
      });
    }
    if (inferredType === 'date' && dateFormatCounts.size > 1) {
      inconsistentFormats.push({
        issue: `Mixed date formats detected (${Array.from(dateFormatCounts.keys()).join(' vs ')})`,
        examples: nonNullStrings.slice(0, 3),
        affectedCount: nonNullCount,
      });
    }
    if (inferredType === 'categorical' && exactUnique.size > normalizedUnique.size) {
      inconsistentFormats.push({
        issue: 'Inconsistent letter casing across category labels',
        examples: Array.from(exactUnique).slice(0, 4),
        affectedCount: exactUnique.size - normalizedUnique.size,
      });
    }
    const leadingTrailingCount = rawValues.filter((v) => !isMissing(v) && v !== v.trim()).length;
    if (leadingTrailingCount > 0) {
      inconsistentFormats.push({
        issue: 'Leading or trailing whitespace detected in values',
        examples: rawValues.filter((v) => !isMissing(v) && v !== v.trim()).slice(0, 3).map((v) => `"${v}"`),
        affectedCount: leadingTrailingCount,
      });
    }

    typeBreakdown[inferredType]++;

    const profile: ColumnProfile = {
      name: col,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      cardinalityRatio,
      cardinalityLevel,
      isConstant,
      isPotentialId,
      irrelevantReason,
      inconsistentFormats,
      sampleValues: Array.from(exactUnique).slice(0, 5),
    };

    // Populate numeric/string maps & type-specific stats
    const numSeries: (number | null)[] = new Array(profiledRowsCount).fill(null);
    const strSeries: (string | null)[] = new Array(profiledRowsCount).fill(null);

    if (inferredType === 'numerical') {
      const nums: number[] = [];
      for (let i = 0; i < profiledRowsCount; i++) {
        const raw = rawValues[i];
        if (!isMissing(raw)) {
          const parsed = parseNumericToken(raw);
          if (parsed.valid) {
            nums.push(parsed.value);
            numSeries[i] = parsed.value;
          }
        }
      }
      if (nums.length > 0) {
        const sorted = [...nums].sort((a, b) => a - b);
        const min = sorted[0];
        const max = sorted[sorted.length - 1];
        const mean = nums.reduce((s, v) => s + v, 0) / nums.length;
        const median = quantile(sorted, 0.5);
        const q1 = quantile(sorted, 0.25);
        const q3 = quantile(sorted, 0.75);
        const iqr = q3 - q1;
        const variance =
          nums.length > 1 ? nums.reduce((s, v) => s + (v - mean) ** 2, 0) / (nums.length - 1) : 0;
        const stdDev = Math.sqrt(variance);
        const skewness =
          stdDev > 0 && nums.length >= 3
            ? nums.reduce((s, v) => s + ((v - mean) / stdDev) ** 3, 0) / nums.length
            : 0;

        const lowerBound = q1 - 1.5 * iqr;
        const upperBound = q3 + 1.5 * iqr;
        const outliers = iqr > 0 ? nums.filter((v) => v < lowerBound || v > upperBound) : [];

        // Mode
        const freqMap = new Map<number, number>();
        for (const v of nums) freqMap.set(v, (freqMap.get(v) ?? 0) + 1);
        let modeVal: number | null = null;
        let maxFreq = 0;
        for (const [k, c] of freqMap.entries()) {
          if (c > maxFreq) {
            maxFreq = c;
            modeVal = k;
          }
        }

        profile.min = Number(min.toFixed(4));
        profile.max = Number(max.toFixed(4));
        profile.mean = Number(mean.toFixed(4));
        profile.median = Number(median.toFixed(4));
        profile.mode = modeVal !== null ? Number(modeVal.toFixed(4)) : null;
        profile.q1 = Number(q1.toFixed(4));
        profile.q3 = Number(q3.toFixed(4));
        profile.iqr = Number(iqr.toFixed(4));
        profile.variance = Number(variance.toFixed(4));
        profile.stdDev = Number(stdDev.toFixed(4));
        profile.skewness = Number(skewness.toFixed(3));
        profile.outlierCount = outliers.length;
        profile.outlierPct = Number(((outliers.length / nums.length) * 100).toFixed(2));
        profile.outlierLowerBound = Number(lowerBound.toFixed(3));
        profile.outlierUpperBound = Number(upperBound.toFixed(3));
        profile.sampleOutliers = outliers.slice(0, 6).map((v) => Number(v.toFixed(3)));
        profile.histogram = buildHistogram(sorted, 10);

        if (outliers.length > 0 && !isPotentialId) {
          qualityIssues.push({
            id: `issue_outlier_${col}`,
            severity: profile.outlierPct > 5 ? 'high' : 'low',
            category: 'outliers',
            column: col,
            title: `${outliers.length} statistical outliers in ${col}`,
            description: `${profile.outlierPct}% of values fall outside the 1.5×IQR fence [${lowerBound.toFixed(1)}, ${upperBound.toFixed(1)}].`,
            affectedCount: outliers.length,
            affectedPct: profile.outlierPct,
            recommendedAction: 'cap_outliers_iqr',
            recommendedActionLabel: 'Cap outliers (IQR Winsorization)',
            preprocessingRationale: 'Reduces leverage of extreme values on linear models, distance metrics, and means.',
          });
        }
      }
    } else if (inferredType === 'categorical' || inferredType === 'boolean') {
      const freqMap = new Map<string, number>();
      for (let i = 0; i < profiledRowsCount; i++) {
        const raw = rawValues[i];
        if (!isMissing(raw)) {
          const val = raw.trim();
          strSeries[i] = val;
          freqMap.set(val, (freqMap.get(val) ?? 0) + 1);
        }
      }
      const sortedCats = Array.from(freqMap.entries()).sort((a, b) => b[1] - a[1]);
      profile.mode = sortedCats[0]?.[0] ?? null;
      profile.topValues = sortedCats.slice(0, 10).map(([value, count]) => ({
        value,
        count,
        pct: Number(((count / Math.max(1, nonNullCount)) * 100).toFixed(2)),
      }));
    } else if (inferredType === 'date') {
      const timestamps: number[] = [];
      const monthCounts = new Map<string, number>();
      for (let i = 0; i < profiledRowsCount; i++) {
        const raw = rawValues[i];
        if (!isMissing(raw)) {
          strSeries[i] = raw.trim();
          const parsed = parseDateToken(raw);
          if (parsed.valid) {
            timestamps.push(parsed.timestamp);
            const ym = new Date(parsed.timestamp).toISOString().slice(0, 7);
            monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1);
          }
        }
      }
      if (timestamps.length > 0) {
        const minTs = Math.min(...timestamps);
        const maxTs = Math.max(...timestamps);
        profile.minDate = new Date(minTs).toISOString().slice(0, 10);
        profile.maxDate = new Date(maxTs).toISOString().slice(0, 10);
        profile.dateSpanDays = Math.round((maxTs - minTs) / 86400000);
        profile.timeSeriesDistribution = Array.from(monthCounts.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(0, 24)
          .map(([period, count]) => ({ period, count }));
      }
    } else {
      // text
      const lengths = nonNullStrings.map((s) => s.length);
      for (let i = 0; i < profiledRowsCount; i++) {
        if (!isMissing(rawValues[i])) strSeries[i] = rawValues[i].trim();
      }
      if (lengths.length > 0) {
        profile.avgLength = Number((lengths.reduce((s, v) => s + v, 0) / lengths.length).toFixed(1));
        profile.minLength = Math.min(...lengths);
        profile.maxLength = Math.max(...lengths);
      }
    }

    numericMaps[col] = numSeries;
    stringMaps[col] = strSeries;

    // Missing value quality issue
    if (missingCount > 0) {
      const useMedian = inferredType === 'numerical' && Math.abs(profile.skewness ?? 0) >= 0.8;
      const action =
        inferredType === 'numerical' ? (useMedian ? 'impute_median' : 'impute_mean') : 'impute_mode';
      const actionLabel =
        inferredType === 'numerical'
          ? useMedian
            ? `Impute missing with median (${profile.median})`
            : `Impute missing with mean (${profile.mean?.toFixed(2)})`
          : `Impute missing with mode (${profile.mode ?? 'most frequent'})`;

      qualityIssues.push({
        id: `issue_missing_${col}`,
        severity: missingPct > 15 ? 'high' : missingPct > 3 ? 'medium' : 'low',
        category: 'missing_values',
        column: col,
        title: `${missingCount.toLocaleString()} missing values (${missingPct}%) in ${col}`,
        description: `${missingCount.toLocaleString()} records lack a valid value for ${col}.`,
        affectedCount: missingCount,
        affectedPct: missingPct,
        recommendedAction: action,
        recommendedActionLabel: actionLabel,
        preprocessingRationale:
          inferredType === 'numerical'
            ? useMedian
              ? 'Median imputation is robust against skewed distributions and outliers.'
              : 'Mean imputation preserves sample average when distribution is approximately symmetric.'
            : 'Mode imputation fills gaps with the most frequent category without inventing unseen classes.',
      });
    }

    // Inconsistent format quality issues
    if (inconsistentFormats.length > 0) {
      const firstInc = inconsistentFormats[0];
      const action =
        inferredType === 'date'
          ? 'parse_dates'
          : 'normalize_text_case';
      qualityIssues.push({
        id: `issue_format_${col}`,
        severity: 'medium',
        category: 'inconsistent_format',
        column: col,
        title: `Format inconsistency in ${col}`,
        description: firstInc.issue,
        affectedCount: firstInc.affectedCount,
        affectedPct: Number(((firstInc.affectedCount / profiledRowsCount) * 100).toFixed(2)),
        recommendedAction: action,
        recommendedActionLabel:
          inferredType === 'date' ? 'Standardize to ISO-8601 dates' : 'Trim whitespace & standardize casing',
        preprocessingRationale: 'Prevents duplicate category splits (e.g. "USA" vs "usa") and parsing errors.',
      });
    }

    // Constant or ID column quality issue
    if (isConstant || isPotentialId) {
      qualityIssues.push({
        id: `issue_irrelevant_${col}`,
        severity: isConstant ? 'medium' : 'low',
        category: 'constant_or_id',
        column: col,
        title: isConstant ? `Constant column: ${col}` : `Identifier column detected: ${col}`,
        description: irrelevantReason ?? 'Non-informative feature for modeling.',
        affectedCount: profiledRowsCount,
        affectedPct: 100,
        recommendedAction: 'drop_column',
        recommendedActionLabel: `Exclude ${col} from modeling`,
        preprocessingRationale: 'Dropping zero-variance or unique ID columns prevents overfitting and noise.',
      });
    }

    columns.push(profile);
  }

  // Compute transparent Data Quality Score
  const totalCells = profiledRowsCount * headers.length;
  const totalMissingCells = columns.reduce((s, c) => s + c.missingCount, 0);
  const totalMissingPct = Number(((totalMissingCells / Math.max(1, totalCells)) * 100).toFixed(2));
  const completeness = Math.max(0, Math.min(100, Number((100 - totalMissingPct * 1.8).toFixed(1))));
  const uniqueness = Math.max(0, Math.min(100, Number((100 - duplicateRowPct * 2).toFixed(1))));

  const formatIssueCols = columns.filter((c) => c.inconsistentFormats.length > 0).length;
  const consistency = Math.max(
    0,
    Math.min(100, Number((100 - (formatIssueCols / Math.max(1, headers.length)) * 35).toFixed(1)))
  );

  const numCols = columns.filter((c) => c.inferredType === 'numerical');
  const avgOutlierPct =
    numCols.length > 0
      ? numCols.reduce((s, c) => s + (c.outlierPct ?? 0), 0) / numCols.length
      : 0;
  const outlierHealth = Math.max(0, Math.min(100, Number((100 - avgOutlierPct * 2.2).toFixed(1))));

  const overallScore = Number(
    (completeness * 0.35 + uniqueness * 0.25 + consistency * 0.25 + outlierHealth * 0.15).toFixed(1)
  );

  const quality: DataQualityReport = {
    overallScore,
    dimensions: {
      completeness,
      uniqueness,
      consistency,
      outlierHealth,
    },
    totalMissingCells,
    totalMissingPct,
    duplicateRowCount,
    duplicateRowPct,
    columnsWithMissing: columns.filter((c) => c.missingCount > 0).length,
    columnsWithOutliers: columns.filter((c) => (c.outlierCount ?? 0) > 0).length,
    constantOrIdColumns: columns.filter((c) => c.isConstant || c.isPotentialId).map((c) => c.name),
    issues: qualityIssues.sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return rank[a.severity] - rank[b.severity];
    }),
  };

  const statistics = computeStatistics(rowsToProfile, columns, numericMaps, stringMaps);

  const previewRows = rawRows.slice(0, 50).map((row) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const h of headers) {
      const val = row[h] ?? '';
      out[h] = isMissing(val) ? null : val.trim();
    }
    return out;
  });

  const datasetId = crypto.randomUUID();
  const profile: DatasetProfile = {
    datasetId,
    fileName,
    fileSizeBytes,
    fileType,
    uploadedAt: new Date().toISOString(),
    totalRows,
    totalColumns: headers.length,
    wasSampledForProfiling,
    profiledRowsCount,
    typeBreakdown,
    columns,
    quality,
    statistics,
    previewRows,
  };

  saveStoredDataset(datasetId, { profile, headers, rawRows });
  return profile;
}

export function applyPreprocessingSteps(
  stored: StoredDataset,
  steps: PreprocessingStepInput[]
): CleanedDatasetSummary {
  const { profile, headers, rawRows } = stored;
  let workingHeaders = [...headers];
  let workingRows = rawRows.map((r) => ({ ...r }));

  // 1. Drop duplicates first if requested
  if (steps.some((s) => s.action === 'drop_duplicates')) {
    const seen = new Set<string>();
    workingRows = workingRows.filter((row) => {
      const sig = workingHeaders.map((h) => (row[h] ?? '').trim()).join('\u0001');
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }

  // 2. Column-level transformations
  const droppedCols = new Set<string>();
  const colProfileMap = new Map(profile.columns.map((c) => [c.name, c]));

  for (const step of steps) {
    if (step.action === 'drop_column') {
      droppedCols.add(step.column);
      continue;
    }
    if (!workingHeaders.includes(step.column)) continue;
    const colProf = colProfileMap.get(step.column);

    if (step.action === 'impute_mean' && colProf?.mean !== undefined) {
      const fill = String(Number(colProf.mean.toFixed(4)));
      for (const row of workingRows) {
        if (isMissing(row[step.column])) row[step.column] = fill;
      }
    } else if (step.action === 'impute_median' && colProf?.median !== undefined) {
      const fill = String(Number(colProf.median.toFixed(4)));
      for (const row of workingRows) {
        if (isMissing(row[step.column])) row[step.column] = fill;
      }
    } else if (step.action === 'impute_mode' && colProf?.mode !== undefined && colProf.mode !== null) {
      const fill = String(colProf.mode);
      for (const row of workingRows) {
        if (isMissing(row[step.column])) row[step.column] = fill;
      }
    } else if (
      step.action === 'cap_outliers_iqr' &&
      colProf?.outlierLowerBound !== undefined &&
      colProf?.outlierUpperBound !== undefined
    ) {
      const lo = colProf.outlierLowerBound;
      const hi = colProf.outlierUpperBound;
      for (const row of workingRows) {
        if (!isMissing(row[step.column])) {
          const parsed = parseNumericToken(row[step.column]);
          if (parsed.valid) {
            const capped = Math.min(hi, Math.max(lo, parsed.value));
            row[step.column] = String(Number(capped.toFixed(4)));
          }
        }
      }
    } else if (step.action === 'normalize_text_case') {
      for (const row of workingRows) {
        const val = row[step.column];
        if (!isMissing(val)) {
          const trimmed = val.trim();
          // Title case words for consistency
          row[step.column] = trimmed
            .split(/\s+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
        }
      }
    } else if (step.action === 'parse_dates') {
      for (const row of workingRows) {
        const val = row[step.column];
        if (!isMissing(val)) {
          const parsed = parseDateToken(val);
          if (parsed.valid) {
            row[step.column] = new Date(parsed.timestamp).toISOString().slice(0, 10);
          }
        }
      }
    } else if (
      step.action === 'standardize_zscore' &&
      colProf?.mean !== undefined &&
      colProf?.stdDev !== undefined &&
      colProf.stdDev > 0
    ) {
      const m = colProf.mean;
      const sd = colProf.stdDev;
      for (const row of workingRows) {
        if (!isMissing(row[step.column])) {
          const parsed = parseNumericToken(row[step.column]);
          if (parsed.valid) {
            row[step.column] = String(Number(((parsed.value - m) / sd).toFixed(4)));
          }
        }
      }
    } else if (
      step.action === 'normalize_minmax' &&
      colProf?.min !== undefined &&
      colProf?.max !== undefined &&
      colProf.max > colProf.min
    ) {
      const mn = colProf.min;
      const span = colProf.max - colProf.min;
      for (const row of workingRows) {
        if (!isMissing(row[step.column])) {
          const parsed = parseNumericToken(row[step.column]);
          if (parsed.valid) {
            row[step.column] = String(Number(((parsed.value - mn) / span).toFixed(4)));
          }
        }
      }
    }
  }

  workingHeaders = workingHeaders.filter((h) => !droppedCols.has(h));
  const finalRows = workingRows.map((row) => {
    const clean: Record<string, string> = {};
    for (const h of workingHeaders) {
      clean[h] = row[h] ?? '';
    }
    return clean;
  });

  // Recount remaining missing cells and duplicates
  let remainingMissingCells = 0;
  const seenAfter = new Set<string>();
  let remainingDuplicates = 0;

  for (const row of finalRows) {
    const sig = workingHeaders.map((h) => (row[h] ?? '').trim()).join('\u0001');
    if (seenAfter.has(sig)) remainingDuplicates++;
    else seenAfter.add(sig);

    for (const h of workingHeaders) {
      if (isMissing(row[h])) remainingMissingCells++;
    }
  }

  const csvContent = Papa.unparse(finalRows, { columns: workingHeaders });
  const previewRows = finalRows.slice(0, 40).map((r) => {
    const out: Record<string, string | number | boolean | null> = {};
    for (const h of workingHeaders) {
      out[h] = isMissing(r[h]) ? null : r[h];
    }
    return out;
  });

  return {
    appliedSteps: steps,
    originalRows: rawRows.length,
    cleanedRows: finalRows.length,
    originalColumns: headers.length,
    cleanedColumns: workingHeaders.length,
    remainingMissingCells,
    remainingDuplicates,
    previewRows,
    columnNames: workingHeaders,
    csvContent,
  };
}
