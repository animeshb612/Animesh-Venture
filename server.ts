import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  chatWithDatasetAdvisor,
  formatGeminiError,
  generateDynamicAiAnalysis,
} from './server/geminiAdvisor.ts';
import {
  applyPreprocessingSteps,
  getStoredDataset,
  parseUploadedBuffer,
  profileDataset,
  removeStoredDataset,
} from './server/profiler.ts';
import { getSampleDatasetCsv, SAMPLE_DATASETS } from './server/sampleDatasets.ts';
import type { AiAnalysisResult, ChatMessage, PreprocessingStepInput } from './src/types/analytics.ts';

dotenv.config();

const PORT = 3000;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // List available sample datasets
  app.get('/api/samples', (_req, res) => {
    res.json({ samples: SAMPLE_DATASETS });
  });

  // Load and profile a sample dataset
  app.post('/api/samples/:sampleId/load', (req, res) => {
    try {
      const sample = getSampleDatasetCsv(req.params.sampleId);
      if (!sample) {
        res.status(404).json({ error: 'Sample dataset not found.' });
        return;
      }
      const buffer = Buffer.from(sample.csv, 'utf8');
      const parsed = parseUploadedBuffer(buffer, sample.fileName);
      const profile = profileDataset(
        parsed.headers,
        parsed.rows,
        sample.fileName,
        buffer.length,
        'sample'
      );
      res.json({ profile });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample dataset.';
      res.status(500).json({ error: msg });
    }
  });

  // Upload and automatically profile CSV, XLS, or XLSX dataset
  app.post('/api/datasets/upload', (req, res) => {
    upload.single('file')(req, res, (uploadErr) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'File exceeds the 50 MB upload limit. Please upload a smaller or filtered dataset.',
          });
          return;
        }
        res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
        return;
      }

      try {
        if (!req.file) {
          res.status(400).json({ error: 'No file uploaded. Please attach a CSV, XLS, or XLSX file.' });
          return;
        }
        const safeName = path.basename(req.file.originalname || 'dataset.csv');
        const ext = path.extname(safeName).toLowerCase();
        if (!['.csv', '.xls', '.xlsx'].includes(ext)) {
          res.status(400).json({
            error: 'Unsupported file type. Only .csv, .xls, and .xlsx files are accepted.',
          });
          return;
        }

        const parsed = parseUploadedBuffer(req.file.buffer, safeName);
        const profile = profileDataset(
          parsed.headers,
          parsed.rows,
          safeName,
          req.file.size,
          parsed.fileType
        );
        res.json({ profile });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to parse and profile the uploaded dataset.';
        res.status(400).json({ error: msg });
      }
    });
  });

  // Apply user-approved preprocessing steps non-destructively
  app.post('/api/datasets/:datasetId/preprocess', (req, res) => {
    try {
      const stored = getStoredDataset(req.params.datasetId);
      if (!stored) {
        res.status(404).json({
          error: 'Dataset session expired or not found. Please re-upload your dataset.',
        });
        return;
      }
      const steps = Array.isArray(req.body?.steps) ? (req.body.steps as PreprocessingStepInput[]) : [];
      if (steps.length === 0) {
        res.status(400).json({ error: 'Select at least one preprocessing action to apply.' });
        return;
      }
      const cleaned = applyPreprocessingSteps(stored, steps);
      res.json({ cleaned });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Preprocessing failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Remove uploaded dataset from server memory
  app.delete('/api/datasets/:datasetId', (req, res) => {
    removeStoredDataset(req.params.datasetId);
    res.json({ removed: true });
  });

  // Dynamic Gemini AI analysis (objectives, ranked ML algorithms, statistical techniques, business insights)
  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const datasetId = String(req.body?.datasetId || '');
      const stored = getStoredDataset(datasetId);
      if (!stored) {
        res.status(404).json({
          error: 'Dataset not found in active session. Please upload or load a dataset first.',
        });
        return;
      }
      const analysis = await generateDynamicAiAnalysis(stored.profile);
      res.json({ analysis });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Grounded AI Data Analyst Chatbot
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const datasetId = String(req.body?.datasetId || '');
      const question = String(req.body?.question || '').trim();
      const history = Array.isArray(req.body?.history) ? (req.body.history as ChatMessage[]) : [];
      const analysis = (req.body?.analysis ?? null) as AiAnalysisResult | null;

      if (!question) {
        res.status(400).json({ error: 'Please enter a question for the AI Data Analyst.' });
        return;
      }
      const stored = getStoredDataset(datasetId);
      if (!stored) {
        res.status(404).json({
          error: 'Dataset not found in active session. Please upload or load a dataset first.',
        });
        return;
      }

      const answer = await chatWithDatasetAdvisor(stored.profile, analysis, history, question);
      res.json({ answer });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Mount Vite dev middleware or serve static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DataMind AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DataMind AI server:', err);
  process.exit(1);
});
