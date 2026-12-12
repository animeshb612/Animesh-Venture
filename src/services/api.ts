import type {
  AiAnalysisResult,
  ChatMessage,
  CleanedDatasetSummary,
  DatasetProfile,
  PreprocessingStepInput,
  SampleDatasetInfo,
} from '../types/analytics';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function fetchSampleDatasets(): Promise<SampleDatasetInfo[]> {
  const res = await fetch('/api/samples');
  const data = await parseJsonOrThrow<{ samples: SampleDatasetInfo[] }>(res);
  return data.samples;
}

export async function loadSampleDataset(sampleId: string): Promise<DatasetProfile> {
  const res = await fetch(`/api/samples/${encodeURIComponent(sampleId)}/load`, {
    method: 'POST',
  });
  const data = await parseJsonOrThrow<{ profile: DatasetProfile }>(res);
  return data.profile;
}

export async function uploadDatasetFile(file: File): Promise<DatasetProfile> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/datasets/upload', {
    method: 'POST',
    body: formData,
  });
  const data = await parseJsonOrThrow<{ profile: DatasetProfile }>(res);
  return data.profile;
}

export async function applyDatasetPreprocessing(
  datasetId: string,
  steps: PreprocessingStepInput[]
): Promise<CleanedDatasetSummary> {
  const res = await fetch(`/api/datasets/${encodeURIComponent(datasetId)}/preprocess`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ steps }),
  });
  const data = await parseJsonOrThrow<{ cleaned: CleanedDatasetSummary }>(res);
  return data.cleaned;
}

export async function deleteDatasetSession(datasetId: string): Promise<void> {
  await fetch(`/api/datasets/${encodeURIComponent(datasetId)}`, {
    method: 'DELETE',
  }).catch(() => undefined);
}

export async function runAiAnalysis(datasetId: string): Promise<AiAnalysisResult> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ datasetId }),
  });
  const data = await parseJsonOrThrow<{ analysis: AiAnalysisResult }>(res);
  return data.analysis;
}

export async function sendAiChatQuestion(
  datasetId: string,
  question: string,
  history: ChatMessage[],
  analysis: AiAnalysisResult | null
): Promise<string> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ datasetId, question, history, analysis }),
  });
  const data = await parseJsonOrThrow<{ answer: string }>(res);
  return data.answer;
}
