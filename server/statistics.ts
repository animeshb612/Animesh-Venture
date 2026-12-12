import type {
  CalculatedStatisticalTest,
  ColumnProfile,
  ComputedStatistics,
  CorrelationPair,
} from '../src/types/analytics.ts';

// Numerical approximations for exact p-values (Gamma, Incomplete Beta, Student-t, F, Chi-Square)

function logGamma(z: number): number {
  const cof = [
    76.18009172947146,
    -86.50532032941677,
    24.01409824083091,
    -1.231739572450155,
    0.1208650973866179e-2,
    -0.5395239384953e-5,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200;
  const EPS = 3e-7;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1.0) < EPS) break;
  }
  return h;
}

function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function gser(a: number, x: number): number {
  const gln = logGamma(a);
  if (x <= 0) return 0;
  let ap = a;
  let sum = 1 / a;
  let del = sum;
  for (let n = 1; n <= 200; n++) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) < Math.abs(sum) * 3e-7) {
      return sum * Math.exp(-x + a * Math.log(x) - gln);
    }
  }
  return sum * Math.exp(-x + a * Math.log(x) - gln);
}

function gcf(a: number, x: number): number {
  const gln = logGamma(a);
  const FPMIN = 1e-30;
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-7) break;
  }
  return Math.exp(-x + a * Math.log(x) - gln) * h;
}

function gammp(a: number, x: number): number {
  if (x < 0 || a <= 0) return 0;
  if (x < a + 1) return gser(a, x);
  return 1 - gcf(a, x);
}

export function studentTPValue(tAbs: number, df: number): number {
  if (!Number.isFinite(tAbs) || !Number.isFinite(df) || df <= 0) return 1;
  const x = df / (df + tAbs * tAbs);
  return Math.min(1, Math.max(0, betai(df / 2, 0.5, x)));
}

export function fDistPValue(f: number, df1: number, df2: number): number {
  if (!Number.isFinite(f) || f <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = df2 / (df2 + df1 * f);
  return Math.min(1, Math.max(0, betai(df2 / 2, df1 / 2, x)));
}

export function chiSquarePValue(chiSq: number, df: number): number {
  if (!Number.isFinite(chiSq) || chiSq < 0 || df <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - gammp(df / 2, chiSq / 2)));
}

export function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, num / denom));
}

export function computeStatistics(
  rows: Record<string, string | number | boolean | null>[],
  columns: ColumnProfile[],
  numericMaps: Record<string, (number | null)[]>,
  stringMaps: Record<string, (string | null)[]>
): ComputedStatistics {
  const numericCols = columns
    .filter((c) => c.inferredType === 'numerical' && !c.isConstant && !c.isPotentialId)
    .slice(0, 14)
    .map((c) => c.name);

  const matrix: number[][] = numericCols.map(() => numericCols.map(() => 0));
  const pairs: CorrelationPair[] = [];

  for (let i = 0; i < numericCols.length; i++) {
    matrix[i][i] = 1;
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i];
      const colB = numericCols[j];
      const arrA = numericMaps[colA];
      const arrB = numericMaps[colB];
      const xs: number[] = [];
      const ys: number[] = [];
      for (let k = 0; k < rows.length; k++) {
        const a = arrA[k];
        const b = arrB[k];
        if (a !== null && b !== null && Number.isFinite(a) && Number.isFinite(b)) {
          xs.push(a);
          ys.push(b);
        }
      }
      const r = xs.length >= 3 ? Number(pearsonCorrelation(xs, ys).toFixed(4)) : 0;
      matrix[i][j] = r;
      matrix[j][i] = r;

      const absR = Math.abs(r);
      if (xs.length >= 5) {
        pairs.push({
          colA,
          colB,
          pearsonR: r,
          strength: absR >= 0.65 ? 'strong' : absR >= 0.35 ? 'moderate' : 'weak',
          direction: r >= 0 ? 'positive' : 'negative',
          sampleSize: xs.length,
        });
      }
    }
  }

  pairs.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));
  const topCorrelations = pairs.slice(0, 12);

  const calculatedTests: CalculatedStatisticalTest[] = [];

  // 1. Simple Linear Regression for top strong/moderate correlated numeric pairs
  const regCandidates = topCorrelations.filter((p) => Math.abs(p.pearsonR) >= 0.25).slice(0, 3);
  for (const pair of regCandidates) {
    const arrA = numericMaps[pair.colA];
    const arrB = numericMaps[pair.colB];
    const xs: number[] = [];
    const ys: number[] = [];
    for (let k = 0; k < rows.length; k++) {
      const a = arrA[k];
      const b = arrB[k];
      if (a !== null && b !== null) {
        xs.push(a);
        ys.push(b);
      }
    }
    const n = xs.length;
    if (n < 6) continue;
    const meanX = xs.reduce((s, v) => s + v, 0) / n;
    const meanY = ys.reduce((s, v) => s + v, 0) / n;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      sxx += (xs[i] - meanX) ** 2;
      sxy += (xs[i] - meanX) * (ys[i] - meanY);
    }
    if (sxx === 0) continue;
    const slope = sxy / sxx;
    const r2 = pair.pearsonR ** 2;
    const tStat =
      Math.abs(pair.pearsonR) >= 0.9999
        ? 999
        : pair.pearsonR * Math.sqrt((n - 2) / Math.max(1e-12, 1 - r2));
    const pVal = studentTPValue(Math.abs(tStat), n - 2);
    calculatedTests.push({
      id: `reg_${pair.colA}_${pair.colB}`,
      testType: 'linear_regression',
      testName: `OLS Linear Regression: ${pair.colB} ~ ${pair.colA}`,
      variables: [pair.colA, pair.colB],
      statisticLabel: 't-stat',
      statisticValue: Number(tStat.toFixed(3)),
      pValue: Number(pVal.toFixed(5)),
      effectSizeLabel: 'R² (Variance Explained)',
      effectSizeValue: Number(r2.toFixed(4)),
      degreesOfFreedom: `df = ${n - 2}`,
      isSignificantAt05: pVal < 0.05,
      interpretation: `Slope = ${slope.toFixed(3)}, r = ${pair.pearsonR.toFixed(3)}, R² = ${(r2 * 100).toFixed(1)}% (n = ${n}). ${pVal < 0.05 ? 'Statistically significant linear association at α = 0.05.' : 'No statistically significant linear association at α = 0.05.'}`,
    });
  }

  // 2. Welch's t-test for 2-level categorical/boolean vs numerical columns
  const binaryCols = columns.filter(
    (c) =>
      (c.inferredType === 'boolean' || c.inferredType === 'categorical') &&
      !c.isConstant &&
      !c.isPotentialId &&
      c.uniqueCount === 2
  );

  for (const binCol of binaryCols.slice(0, 2)) {
    const strArr = stringMaps[binCol.name];
    for (const numName of numericCols.slice(0, 3)) {
      const numArr = numericMaps[numName];
      const groups = new Map<string, number[]>();
      for (let i = 0; i < rows.length; i++) {
        const g = strArr[i];
        const v = numArr[i];
        if (g !== null && v !== null && Number.isFinite(v)) {
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g)!.push(v);
        }
      }
      const entries = Array.from(groups.entries()).filter(([, vals]) => vals.length >= 3);
      if (entries.length !== 2) continue;
      const [g1Name, g1] = entries[0];
      const [g2Name, g2] = entries[1];
      const m1 = g1.reduce((s, v) => s + v, 0) / g1.length;
      const m2 = g2.reduce((s, v) => s + v, 0) / g2.length;
      const v1 = g1.reduce((s, v) => s + (v - m1) ** 2, 0) / (g1.length - 1);
      const v2 = g2.reduce((s, v) => s + (v - m2) ** 2, 0) / (g2.length - 1);
      const se = Math.sqrt(v1 / g1.length + v2 / g2.length);
      if (se === 0) continue;
      const tVal = (m1 - m2) / se;
      const numDf = (v1 / g1.length + v2 / g2.length) ** 2;
      const denDf =
        (v1 / g1.length) ** 2 / (g1.length - 1) + (v2 / g2.length) ** 2 / (g2.length - 1);
      const df = denDf > 0 ? numDf / denDf : g1.length + g2.length - 2;
      const pVal = studentTPValue(Math.abs(tVal), df);
      const pooledStd = Math.sqrt(
        ((g1.length - 1) * v1 + (g2.length - 1) * v2) / (g1.length + g2.length - 2)
      );
      const cohensD = pooledStd > 0 ? Math.abs(m1 - m2) / pooledStd : 0;

      calculatedTests.push({
        id: `ttest_${binCol.name}_${numName}`,
        testType: 'welch_t_test',
        testName: `Welch Two-Sample t-Test: ${numName} by ${binCol.name}`,
        variables: [binCol.name, numName],
        statisticLabel: 't-stat',
        statisticValue: Number(tVal.toFixed(3)),
        pValue: Number(pVal.toFixed(5)),
        effectSizeLabel: "Cohen's d",
        effectSizeValue: Number(cohensD.toFixed(3)),
        degreesOfFreedom: `df = ${df.toFixed(1)}`,
        isSignificantAt05: pVal < 0.05,
        interpretation: `${g1Name} (mean = ${m1.toFixed(2)}, n = ${g1.length}) vs ${g2Name} (mean = ${m2.toFixed(2)}, n = ${g2.length}). ${pVal < 0.05 ? 'Statistically significant difference in group means at α = 0.05.' : 'Difference in means is not statistically significant at α = 0.05.'}`,
        groupSummaries: [
          { group: g1Name, count: g1.length, mean: Number(m1.toFixed(2)), stdDev: Number(Math.sqrt(v1).toFixed(2)) },
          { group: g2Name, count: g2.length, mean: Number(m2.toFixed(2)), stdDev: Number(Math.sqrt(v2).toFixed(2)) },
        ],
      });
    }
  }

  // 3. One-way ANOVA for 3–8 level categorical vs numerical columns
  const multiCatCols = columns.filter(
    (c) =>
      c.inferredType === 'categorical' &&
      !c.isConstant &&
      !c.isPotentialId &&
      c.uniqueCount >= 3 &&
      c.uniqueCount <= 8
  );

  for (const catCol of multiCatCols.slice(0, 2)) {
    const strArr = stringMaps[catCol.name];
    for (const numName of numericCols.slice(0, 2)) {
      const numArr = numericMaps[numName];
      const groups = new Map<string, number[]>();
      for (let i = 0; i < rows.length; i++) {
        const g = strArr[i];
        const v = numArr[i];
        if (g !== null && v !== null && Number.isFinite(v)) {
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g)!.push(v);
        }
      }
      const validGroups = Array.from(groups.entries()).filter(([, vals]) => vals.length >= 2);
      if (validGroups.length < 3) continue;
      const allVals = validGroups.flatMap(([, vals]) => vals);
      const grandMean = allVals.reduce((s, v) => s + v, 0) / allVals.length;
      let ssBetween = 0;
      let ssWithin = 0;
      const groupSummaries: { group: string; count: number; mean: number; stdDev: number }[] = [];

      for (const [gName, vals] of validGroups) {
        const gMean = vals.reduce((s, v) => s + v, 0) / vals.length;
        ssBetween += vals.length * (gMean - grandMean) ** 2;
        const gVar = vals.reduce((s, v) => s + (v - gMean) ** 2, 0);
        ssWithin += gVar;
        groupSummaries.push({
          group: gName,
          count: vals.length,
          mean: Number(gMean.toFixed(2)),
          stdDev: Number(Math.sqrt(gVar / Math.max(1, vals.length - 1)).toFixed(2)),
        });
      }

      const df1 = validGroups.length - 1;
      const df2 = allVals.length - validGroups.length;
      if (df2 <= 0 || ssWithin === 0) continue;
      const msBetween = ssBetween / df1;
      const msWithin = ssWithin / df2;
      const fStat = msBetween / msWithin;
      const pVal = fDistPValue(fStat, df1, df2);
      const etaSq = ssBetween / (ssBetween + ssWithin);

      calculatedTests.push({
        id: `anova_${catCol.name}_${numName}`,
        testType: 'one_way_anova',
        testName: `One-Way ANOVA: ${numName} across ${catCol.name}`,
        variables: [catCol.name, numName],
        statisticLabel: 'F-stat',
        statisticValue: Number(fStat.toFixed(3)),
        pValue: Number(pVal.toFixed(5)),
        effectSizeLabel: 'Eta-squared (η²)',
        effectSizeValue: Number(etaSq.toFixed(4)),
        degreesOfFreedom: `df1 = ${df1}, df2 = ${df2}`,
        isSignificantAt05: pVal < 0.05,
        interpretation: `Compared ${validGroups.length} groups of ${catCol.name} (total n = ${allVals.length}). ${pVal < 0.05 ? 'Significant variance across group means detected (α = 0.05).' : 'No significant mean difference across groups (α = 0.05).'}`,
        groupSummaries,
      });
    }
  }

  // 4. Chi-Square Test of Independence between categorical columns
  const chiCols = columns.filter(
    (c) =>
      (c.inferredType === 'categorical' || c.inferredType === 'boolean') &&
      !c.isConstant &&
      !c.isPotentialId &&
      c.uniqueCount >= 2 &&
      c.uniqueCount <= 8
  );

  for (let i = 0; i < Math.min(chiCols.length, 3); i++) {
    for (let j = i + 1; j < Math.min(chiCols.length, 4); j++) {
      const colA = chiCols[i].name;
      const colB = chiCols[j].name;
      const arrA = stringMaps[colA];
      const arrB = stringMaps[colB];

      const rowKeys = new Set<string>();
      const colKeys = new Set<string>();
      const counts = new Map<string, number>();
      let total = 0;

      for (let k = 0; k < rows.length; k++) {
        const a = arrA[k];
        const b = arrB[k];
        if (a !== null && b !== null) {
          rowKeys.add(a);
          colKeys.add(b);
          const key = `${a}|||${b}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
          total++;
        }
      }

      const rLevels = Array.from(rowKeys);
      const cLevels = Array.from(colKeys);
      if (rLevels.length < 2 || cLevels.length < 2 || total < 10) continue;

      const rowTotals = new Map<string, number>();
      const colTotals = new Map<string, number>();
      for (const r of rLevels) {
        let s = 0;
        for (const c of cLevels) s += counts.get(`${r}|||${c}`) ?? 0;
        rowTotals.set(r, s);
      }
      for (const c of cLevels) {
        let s = 0;
        for (const r of rLevels) s += counts.get(`${r}|||${c}`) ?? 0;
        colTotals.set(c, s);
      }

      let chiSq = 0;
      for (const r of rLevels) {
        for (const c of cLevels) {
          const observed = counts.get(`${r}|||${c}`) ?? 0;
          const expected = ((rowTotals.get(r) ?? 0) * (colTotals.get(c) ?? 0)) / total;
          if (expected > 0) {
            chiSq += ((observed - expected) ** 2) / expected;
          }
        }
      }
      const df = (rLevels.length - 1) * (cLevels.length - 1);
      const pVal = chiSquarePValue(chiSq, df);
      const minDim = Math.min(rLevels.length - 1, cLevels.length - 1);
      const cramersV = minDim > 0 ? Math.sqrt(chiSq / (total * minDim)) : 0;

      calculatedTests.push({
        id: `chi_${colA}_${colB}`,
        testType: 'chi_square',
        testName: `Chi-Square Independence: ${colA} × ${colB}`,
        variables: [colA, colB],
        statisticLabel: 'χ²',
        statisticValue: Number(chiSq.toFixed(3)),
        pValue: Number(pVal.toFixed(5)),
        effectSizeLabel: "Cramér's V",
        effectSizeValue: Number(cramersV.toFixed(3)),
        degreesOfFreedom: `df = ${df}`,
        isSignificantAt05: pVal < 0.05,
        interpretation: `Contingency table (${rLevels.length}×${cLevels.length}, n = ${total}). ${pVal < 0.05 ? 'Variables show statistically significant association (α = 0.05).' : 'No statistically significant dependency detected (α = 0.05).'}`,
      });
    }
  }

  return {
    numericColumns: numericCols,
    correlationMatrix: matrix,
    topCorrelations,
    calculatedTests: calculatedTests.slice(0, 12),
  };
}
