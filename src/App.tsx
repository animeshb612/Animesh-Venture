import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AiAnalysisView } from './components/views/AiAnalysisView';
import { AlgorithmsView } from './components/views/AlgorithmsView';
import { AssistantView } from './components/views/AssistantView';
import { DashboardView } from './components/views/DashboardView';
import { InsightsView } from './components/views/InsightsView';
import { ProfilingView } from './components/views/ProfilingView';
import { QualityView } from './components/views/QualityView';
import { ReportsView } from './components/views/ReportsView';
import { StatisticsView } from './components/views/StatisticsView';
import { UploadView } from './components/views/UploadView';
import {
  applyDatasetPreprocessing,
  deleteDatasetSession,
  fetchSampleDatasets,
  loadSampleDataset,
  runAiAnalysis,
  sendAiChatQuestion,
  uploadDatasetFile,
} from './services/api';
import type {
  AiAnalysisResult,
  ChatMessage,
  CleanedDatasetSummary,
  DatasetProfile,
  NavigationSection,
  PreprocessingStepInput,
  SampleDatasetInfo,
} from './types/analytics';
import { generateAdvisoryPdfReport } from './utils/pdfReport';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavigationSection>('upload');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [samples, setSamples] = useState<SampleDatasetInfo[]>([]);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [cleanedDataset, setCleanedDataset] = useState<CleanedDatasetSummary | null>(null);
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [isPreprocessing, setIsPreprocessing] = useState(false);
  const [preprocessError, setPreprocessError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    fetchSampleDatasets()
      .then(setSamples)
      .catch(() => undefined);
  }, []);

  const triggerAiAnalysisForProfile = useCallback(async (datasetId: string) => {
    setIsAnalyzing(true);
    setAiError(null);
    try {
      const result = await runAiAnalysis(datasetId);
      setAnalysis(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to run Gemini AI analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const activateNewDataset = useCallback(
    async (newProfile: DatasetProfile) => {
      if (profile?.datasetId) {
        deleteDatasetSession(profile.datasetId);
      }
      setProfile(newProfile);
      setCleanedDataset(null);
      setAnalysis(null);
      setChatMessages([]);
      setChatError(null);
      setPreprocessError(null);
      setActiveSection('dashboard');
      await triggerAiAnalysisForProfile(newProfile.datasetId);
    },
    [profile, triggerAiAnalysisForProfile]
  );

  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const newProfile = await uploadDatasetFile(file);
      await activateNewDataset(newProfile);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload dataset.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSample = async (sampleId: string) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const newProfile = await loadSampleDataset(sampleId);
      await activateNewDataset(newProfile);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveDataset = () => {
    if (profile?.datasetId) {
      deleteDatasetSession(profile.datasetId);
    }
    setProfile(null);
    setCleanedDataset(null);
    setAnalysis(null);
    setAiError(null);
    setChatMessages([]);
    setChatError(null);
    setPreprocessError(null);
    setActiveSection('upload');
  };

  const handleApplyPreprocessing = async (steps: PreprocessingStepInput[]) => {
    if (!profile) return;
    setIsPreprocessing(true);
    setPreprocessError(null);
    try {
      const cleaned = await applyDatasetPreprocessing(profile.datasetId, steps);
      setCleanedDataset(cleaned);
    } catch (err) {
      setPreprocessError(err instanceof Error ? err.message : 'Preprocessing failed.');
    } finally {
      setIsPreprocessing(false);
    }
  };

  const handleSendChat = async (question: string) => {
    if (!profile) return;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setIsChatSending(true);
    setChatError(null);
    try {
      const answer = await sendAiChatQuestion(profile.datasetId, question, chatMessages, analysis);
      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: answer,
        timestamp: new Date().toISOString(),
      };
      setChatMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to reach AI Data Analyst.');
    } finally {
      setIsChatSending(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        hasDataset={!!profile}
        hasAnalysis={!!analysis}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          profile={profile}
          hasAnalysis={!!analysis}
          isAnalyzing={isAnalyzing}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateUpload={() => setActiveSection('upload')}
          onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
          onExportPdf={() => profile && generateAdvisoryPdfReport(profile, analysis)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {activeSection === 'dashboard' && (
            <DashboardView
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              aiError={aiError}
              onNavigate={setActiveSection}
              onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
            />
          )}

          {activeSection === 'upload' && (
            <UploadView
              profile={profile}
              samples={samples}
              isUploading={isUploading}
              uploadError={uploadError}
              onUploadFile={handleUploadFile}
              onLoadSample={handleLoadSample}
              onRemoveDataset={handleRemoveDataset}
              onGoToDashboard={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'profiling' && (
            <ProfilingView
              profile={profile}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'quality' && (
            <QualityView
              profile={profile}
              cleanedDataset={cleanedDataset}
              isPreprocessing={isPreprocessing}
              preprocessError={preprocessError}
              onApplyPreprocessing={handleApplyPreprocessing}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'ai-analysis' && (
            <AiAnalysisView
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              aiError={aiError}
              onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
              onNavigateUpload={() => setActiveSection('upload')}
              onGoToAlgorithms={() => setActiveSection('algorithms')}
            />
          )}

          {activeSection === 'algorithms' && (
            <AlgorithmsView
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'statistics' && (
            <StatisticsView
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'insights' && (
            <InsightsView
              profile={profile}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              onRunAiAnalysis={() => profile && triggerAiAnalysisForProfile(profile.datasetId)}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'assistant' && (
            <AssistantView
              profile={profile}
              analysis={analysis}
              messages={chatMessages}
              isSending={isChatSending}
              chatError={chatError}
              onSendMessage={handleSendChat}
              onNavigateUpload={() => setActiveSection('upload')}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              profile={profile}
              analysis={analysis}
              cleanedDataset={cleanedDataset}
              onNavigate={setActiveSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
