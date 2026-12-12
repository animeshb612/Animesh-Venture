import type { SampleDatasetInfo } from '../src/types/analytics.ts';

export const SAMPLE_DATASETS: SampleDatasetInfo[] = [
  {
    id: 'retail_sales',
    name: 'Global Retail Sales & Orders',
    domain: 'Sales & Revenue',
    description:
      'Transactional order dataset with dates, regions, product categories, unit prices, discounts, shipping costs, and revenue — includes realistic missing values, outliers, and mixed date formats.',
    rowsCount: 160,
    columnsCount: 11,
    analyticalFocus: 'Revenue prediction, time-series forecasting & discount impact',
  },
  {
    id: 'hr_attrition',
    name: 'Enterprise HR Employee Attrition',
    domain: 'Human Resources',
    description:
      'Workforce analytics table covering tenure, monthly income, overtime, job satisfaction, performance rating, commute distance, and attrition status.',
    rowsCount: 150,
    columnsCount: 11,
    analyticalFocus: 'Attrition classification, workforce risk drivers & group testing',
  },
  {
    id: 'healthcare_readmission',
    name: 'Hospital Patient Readmission Risk',
    domain: 'Healthcare Clinical Ops',
    description:
      'Clinical encounter dataset capturing patient age, BMI, systolic BP, glucose level, length of stay, prior visits, medication count, and 30-day readmission.',
    rowsCount: 140,
    columnsCount: 10,
    analyticalFocus: 'Readmission risk prediction, clinical anomaly & cohort analysis',
  },
  {
    id: 'customer_segmentation',
    name: 'E-Commerce Customer Behavior (Unsupervised)',
    domain: 'Customer & Marketing',
    description:
      'Customer behavioral metrics without a target label: annual spend, purchase frequency, recency days, avg basket size, web sessions, and return rate.',
    rowsCount: 135,
    columnsCount: 9,
    analyticalFocus: 'Unsupervised clustering (K-Means / DBSCAN), RFM & PCA',
  },
];

// Deterministic PRNG so sample datasets are reproducible and rich
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateRetailSalesCsv(): string {
  const rng = createRng(1042);
  const headers = [
    'Order_ID',
    'Order_Date',
    'Region',
    'Segment',
    'Category',
    'Quantity',
    'Unit_Price',
    'Discount_Pct',
    'Shipping_Cost',
    'Revenue',
    'Profit',
  ];
  const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
  const regionCaseVariants = ['north america', 'EUROPE', 'North America '];
  const segments = ['Enterprise', 'Mid-Market', 'SMB'];
  const categories = ['Cloud Software', 'Hardware Systems', 'Analytics Suite', 'Support Plans'];
  const rows: string[] = [headers.join(',')];

  const baseDate = new Date('2025-01-05').getTime();
  for (let i = 1; i <= 156; i++) {
    const orderId = `ORD-${1000 + i}`;
    const dayOffset = Math.floor((i / 156) * 350 + rng() * 6);
    const d = new Date(baseDate + dayOffset * 86400000);
    const isoDate = d.toISOString().slice(0, 10);
    // Inject occasional mixed date format for quality detector
    const orderDate =
      i % 29 === 0
        ? `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`
        : isoDate;

    let region = regions[Math.floor(rng() * regions.length)];
    if (i % 31 === 0) region = regionCaseVariants[i % regionCaseVariants.length];

    const segment = segments[Math.floor(rng() * segments.length)];
    const category = categories[Math.floor(rng() * categories.length)];
    const qty = Math.max(1, Math.round(2 + rng() * 18));
    const basePrice =
      category === 'Hardware Systems'
        ? 420
        : category === 'Analytics Suite'
          ? 280
          : category === 'Cloud Software'
            ? 190
            : 95;
    const unitPrice = Number((basePrice * (0.85 + rng() * 0.4)).toFixed(2));
    const discount = rng() < 0.25 ? 0 : Number((0.05 + rng() * 0.25).toFixed(2));
    const shipping = i % 18 === 0 ? '' : Number((12 + qty * 2.1 + rng() * 15).toFixed(2)).toString();
    let revenue = qty * unitPrice * (1 - discount);
    // Inject 3 extreme outliers
    if (i === 42 || i === 98 || i === 134) {
      revenue = revenue * 5.2;
    }
    const margin = 0.34 - discount * 0.65 + (rng() - 0.5) * 0.08;
    const profit = Number((revenue * margin).toFixed(2));
    const revStr = i % 24 === 0 ? '' : Number(revenue.toFixed(2)).toString();
    const discStr = i % 21 === 0 ? '' : discount.toString();

    rows.push(
      [
        orderId,
        orderDate,
        region,
        segment,
        category,
        qty,
        unitPrice,
        discStr,
        shipping,
        revStr,
        profit,
      ].join(',')
    );
  }
  // Add 4 exact duplicate rows to test duplicate detector
  rows.push(rows[5]);
  rows.push(rows[12]);
  rows.push(rows[28]);
  rows.push(rows[77]);
  return rows.join('\n');
}

function generateHrAttritionCsv(): string {
  const rng = createRng(2099);
  const headers = [
    'Employee_ID',
    'Department',
    'Role_Level',
    'Age',
    'Years_At_Company',
    'Monthly_Income',
    'Commute_Miles',
    'Overtime',
    'Job_Satisfaction',
    'Performance_Rating',
    'Attrition',
  ];
  const depts = ['Engineering', 'Sales', 'Operations', 'Finance', 'Marketing'];
  const levels = ['Junior', 'Mid', 'Senior', 'Lead'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 147; i++) {
    const empId = `EMP-${4000 + i}`;
    const dept = depts[Math.floor(rng() * depts.length)];
    const level = levels[Math.floor(rng() * levels.length)];
    const age = Math.round(23 + rng() * 34);
    const tenure = Math.min(age - 21, Math.max(0, Math.round(rng() * 14)));
    const levelBase = level === 'Lead' ? 9800 : level === 'Senior' ? 7600 : level === 'Mid' ? 5400 : 3700;
    const deptAdj = dept === 'Engineering' ? 1200 : dept === 'Finance' ? 700 : 0;
    const income = i % 19 === 0 ? '' : Math.round(levelBase + deptAdj + tenure * 180 + (rng() - 0.5) * 900).toString();
    const commute = i % 23 === 0 ? '' : Math.round(2 + rng() * 32).toString();
    const overtime = rng() < 0.34 ? 'Yes' : 'No';
    const satisfaction = Math.min(5, Math.max(1, Math.round(1 + rng() * 4)));
    const perfRating = rng() < 0.72 ? 3 : rng() < 0.88 ? 4 : 5;

    // Realistic attrition driver relationship
    const riskScore =
      (overtime === 'Yes' ? 0.32 : 0) +
      (satisfaction <= 2 ? 0.3 : -0.08) +
      (tenure <= 2 ? 0.2 : -0.05) +
      (Number(commute || 10) > 22 ? 0.15 : 0) +
      rng() * 0.25;
    const attrition = riskScore > 0.55 ? 'Yes' : 'No';

    rows.push(
      [
        empId,
        dept,
        level,
        age,
        tenure,
        income,
        commute,
        overtime,
        satisfaction,
        perfRating,
        attrition,
      ].join(',')
    );
  }
  rows.push(rows[10]);
  rows.push(rows[33]);
  rows.push(rows[65]);
  return rows.join('\n');
}

function generateHealthcareCsv(): string {
  const rng = createRng(3301);
  const headers = [
    'Encounter_ID',
    'Admission_Type',
    'Age',
    'BMI',
    'Systolic_BP',
    'Fasting_Glucose',
    'Num_Medications',
    'Prior_ER_Visits',
    'Length_Of_Stay_Days',
    'Readmitted_30d',
  ];
  const admTypes = ['Emergency', 'Urgent', 'Elective'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 138; i++) {
    const encId = `ENC-${80000 + i}`;
    const adm = admTypes[Math.floor(rng() * admTypes.length)];
    const age = Math.round(28 + rng() * 58);
    const bmi = i % 16 === 0 ? '' : Number((19.5 + rng() * 19 + (i === 55 ? 24 : 0)).toFixed(1)).toString();
    const sbp = Math.round(104 + age * 0.42 + (rng() - 0.5) * 28);
    const glucose = i % 20 === 0 ? '' : Math.round(82 + rng() * 115 + (i === 89 ? 160 : 0)).toString();
    const meds = Math.max(1, Math.round(2 + age * 0.08 + rng() * 8));
    const priorEr = Math.floor(rng() * 5);
    const los = Math.max(1, Math.round(1 + priorEr * 0.9 + (adm === 'Emergency' ? 2 : 0) + rng() * 6));

    const risk =
      (priorEr >= 2 ? 0.3 : 0) +
      (age > 65 ? 0.2 : 0) +
      (Number(glucose || 110) > 165 ? 0.22 : 0) +
      (los >= 7 ? 0.18 : 0) +
      rng() * 0.3;
    const readmitted = risk > 0.62 ? '1' : '0';

    rows.push([encId, adm, age, bmi, sbp, glucose, meds, priorEr, los, readmitted].join(','));
  }
  rows.push(rows[14]);
  rows.push(rows[44]);
  return rows.join('\n');
}

function generateCustomerSegmentationCsv(): string {
  const rng = createRng(5512);
  const headers = [
    'Customer_Code',
    'Channel_Preference',
    'Loyalty_Tier',
    'Recency_Days',
    'Annual_Frequency',
    'Annual_Spend_USD',
    'Avg_Basket_USD',
    'Web_Sessions_90d',
    'Return_Rate_Pct',
  ];
  const channels = ['Mobile App', 'Web Store', 'Omnichannel'];
  const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 135; i++) {
    const code = `CUST-${7000 + i}`;
    const archetype = i % 3; // 3 natural latent clusters
    const channel = channels[Math.floor(rng() * channels.length)];
    const tier = archetype === 0 ? 'Platinum' : archetype === 1 ? (rng() > 0.4 ? 'Gold' : 'Silver') : 'Bronze';
    const recency =
      archetype === 0 ? Math.round(2 + rng() * 18) : archetype === 1 ? Math.round(20 + rng() * 45) : Math.round(75 + rng() * 140);
    const freq =
      archetype === 0 ? Math.round(18 + rng() * 24) : archetype === 1 ? Math.round(6 + rng() * 10) : Math.round(1 + rng() * 4);
    const basket =
      archetype === 0 ? Number((145 + rng() * 110).toFixed(2)) : archetype === 1 ? Number((75 + rng() * 55).toFixed(2)) : Number((32 + rng() * 35).toFixed(2));
    const spend = i % 22 === 0 ? '' : Number((freq * basket * (0.92 + rng() * 0.16)).toFixed(2)).toString();
    const sessions = Math.round(freq * 2.4 + rng() * 14);
    const returnRate = i % 27 === 0 ? '' : Number((archetype === 2 ? 8 + rng() * 18 : 1.5 + rng() * 7).toFixed(1)).toString();

    rows.push([code, channel, tier, recency, freq, spend, basket, sessions, returnRate].join(','));
  }
  return rows.join('\n');
}

export function getSampleDatasetCsv(sampleId: string): { fileName: string; csv: string } | null {
  switch (sampleId) {
    case 'retail_sales':
      return { fileName: 'global_retail_sales_sample.csv', csv: generateRetailSalesCsv() };
    case 'hr_attrition':
      return { fileName: 'enterprise_hr_attrition_sample.csv', csv: generateHrAttritionCsv() };
    case 'healthcare_readmission':
      return { fileName: 'hospital_patient_readmission_sample.csv', csv: generateHealthcareCsv() };
    case 'customer_segmentation':
      return { fileName: 'ecommerce_customer_behavior_sample.csv', csv: generateCustomerSegmentationCsv() };
    default:
      return null;
  }
}
