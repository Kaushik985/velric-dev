import React, { useState } from 'react';
import { CombinedMission } from '@/types';
import { format } from 'date-fns';
import Editor from '@monaco-editor/react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileCode, TestTube, CheckCircle, AlertCircle, MessageSquare, Target, Sparkles, X, Code, Zap, Shield, BookOpen, Clock } from 'lucide-react';
import { api } from '@/utils/apiClient';
import { useRouter } from 'next/router';

interface CandidateMissionsProps {
  missions: CombinedMission[];
  stats: {
    totalCompleted: number;
    v1Count: number;
    v2Count: number;
    averageScore: number;
  };
}

const CandidateMissions: React.FC<CandidateMissionsProps> = ({ missions, stats }) => {
  const router = useRouter();
  const { userId } = router.query;
  const [displayLimit, setDisplayLimit] = useState(10);
  const [selectedMission, setSelectedMission] = useState<CombinedMission | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [detailedMission, setDetailedMission] = useState<any | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const openMissionDetail = async (mission: CombinedMission) => {
    setSelectedMission(mission);
    setIsModalOpen(true);
    setIsLoadingDetail(true);
    setDetailedMission(null);

    try {
      const response = await api.get(`/api/user/${userId}/missions/${mission.id}/detail`);
      if (response.data && response.data.success) {
        setDetailedMission(response.data.mission);
      }
    } catch (error) {
      console.error('Failed to load mission details:', error);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setTimeout(() => {
      setSelectedMission(null);
      setDetailedMission(null);
    }, 300);
  };

  const getCategoryColor = (category: string): string => {
    const categoryLower = category.toLowerCase();
    if (categoryLower.includes('backend') || categoryLower.includes('api')) {
      return 'bg-blue-500/10 text-blue-400 border border-blue-500/30';
    } else if (categoryLower.includes('frontend') || categoryLower.includes('ui')) {
      return 'bg-purple-500/10 text-purple-400 border border-purple-500/30';
    } else if (categoryLower.includes('analytics') || categoryLower.includes('data')) {
      return 'bg-green-500/10 text-green-400 border border-green-500/30';
    } else if (categoryLower.includes('database') || categoryLower.includes('sql')) {
      return 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30';
    } else if (categoryLower.includes('devops') || categoryLower.includes('cloud')) {
      return 'bg-orange-500/10 text-orange-400 border border-orange-500/30';
    }
    return 'bg-gray-500/10 text-gray-400 border border-gray-500/30';
  };

  const getScoreColor = (score: number): string => {
    if (score >= 9) return 'bg-green-500/10 text-green-400 border border-green-500/30';
    if (score >= 8) return 'bg-blue-500/10 text-blue-400 border border-blue-500/30';
    if (score >= 7) return 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30';
    return 'bg-red-500/10 text-red-400 border border-red-500/30';
  };

  const getScoreLabel = (score: number): string => {
    if (score >= 9) return 'Excellent';
    if (score >= 8) return 'Good';
    if (score >= 7) return 'Average';
    return 'Needs Improvement';
  };

  if (missions.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400">
        <p className="text-lg">No completed missions yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-semibold text-white">
        Completed Missions
      </h3>

      {/* Mission List */}
      <div className="space-y-3">
        {missions.slice(0, displayLimit).map((mission) => (
          <div
            key={mission.id}
            onClick={() => openMissionDetail(mission)}
            className="bg-white/5 rounded-lg p-4 border border-white/10 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h4 className="text-lg font-semibold text-white mb-2 truncate">
                  {mission.title}
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Category Badge */}
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getCategoryColor(mission.category)}`}>
                    {mission.category}
                  </span>

                  {/* Mission Type Badge */}
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    mission.type === 'v1'
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                      : 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                  }`}>
                    {mission.type.toUpperCase()}
                  </span>

                  {/* Difficulty Badge */}
                  {mission.difficulty && (
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-white/5 text-gray-400 border border-white/10 capitalize">
                      {mission.difficulty}
                    </span>
                  )}

                  {/* Completion Date */}
                  <span className="text-sm text-gray-400">
                    {mission.completedAt ? format(new Date(mission.completedAt), 'MMM d, yyyy') : 'Date unknown'}
                  </span>
                </div>
              </div>

              {/* Score Display */}
              <div className="flex flex-col items-end gap-1">
                <div className={`px-4 py-2 rounded-lg ${getScoreColor(mission.score)} font-bold text-lg border`}>
                  {mission.score.toFixed(1)}/10
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Show More Button */}
      {missions.length > displayLimit && (
        <button
          onClick={() => setDisplayLimit(prev => prev + 10)}
          className="w-full py-3 px-4 bg-white/5 border border-white/10 rounded-lg text-white font-semibold hover:bg-white/10 transition-colors"
        >
          Show More ({missions.length - displayLimit} remaining)
        </button>
      )}

      {displayLimit > 10 && displayLimit >= missions.length && (
        <button
          onClick={() => setDisplayLimit(10)}
          className="w-full py-3 px-4 bg-white/5 border border-white/10 rounded-lg text-white font-semibold hover:bg-white/10 transition-colors"
        >
          Show Less
        </button>
      )}

      {/* Mission Detail Modal */}
      <AnimatePresence>
        {isModalOpen && selectedMission && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8"
            >
              <div
                className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Sticky Header */}
                <div className="sticky top-0 flex items-center justify-between p-6 border-b border-white/10 bg-[#1C1C1E] z-10">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/20">
                      <Target className="w-5 h-5 text-purple-400" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xl font-semibold text-white">
                        {detailedMission?.title || selectedMission.title}
                      </h2>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${getCategoryColor(detailedMission?.category || selectedMission.category)}`}>
                          {detailedMission?.category || selectedMission.category}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          selectedMission.type === 'v1'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                            : 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                        }`}>
                          {selectedMission.type.toUpperCase()}
                        </span>
                        {(detailedMission?.difficulty || selectedMission.difficulty) && (
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-white/5 text-gray-400 border border-white/10 capitalize">
                            {detailedMission?.difficulty || selectedMission.difficulty}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <motion.button
                    onClick={closeModal}
                    className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <X className="w-5 h-5" />
                  </motion.button>
                </div>

                {/* Loading State */}
                {isLoadingDetail && (
                  <div className="flex flex-col items-center justify-center py-16 px-6">
                    <div className="w-12 h-12 border-2 border-white/20 border-t-purple-500 rounded-full animate-spin mb-4"></div>
                    <p className="text-white font-medium">Loading mission details...</p>
                    <p className="text-gray-400 text-sm mt-1">Please wait</p>
                  </div>
                )}

                {/* Content */}
                {!isLoadingDetail && detailedMission && (
                  <div className="p-6 space-y-6">
                    {/* Score Section - Similar to V2GradeCard */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-[#0D0D0D]/50 border border-white/10 rounded-xl overflow-hidden"
                    >
                      <div className="p-6 text-center">
                        <div className="inline-flex items-center gap-4 mb-2">
                          <div className="text-left">
                            <p className="text-5xl font-bold text-white">{detailedMission.score.toFixed(1)}</p>
                            <p className="text-sm text-gray-400">out of 10</p>
                          </div>
                        </div>
                        <div className={`inline-flex px-4 py-2 rounded-lg ${getScoreColor(detailedMission.score)} font-semibold text-sm mt-2`}>
                          {getScoreLabel(detailedMission.score)}
                        </div>
                      </div>

                      {/* Stats Row for V2 missions */}
                      {detailedMission.submission && (
                        <div className="grid grid-cols-3 gap-4 p-4 border-t border-white/10 bg-[#0D0D0D]/30">
                          <div className="text-center">
                            <p className="text-xl font-bold text-white">
                              {detailedMission.submission.testsSucceeded}/{(detailedMission.submission.testsSucceeded || 0) + (detailedMission.submission.testsFailed || 0) || detailedMission.submission.testsRun || detailedMission.submission.testsTotal || 0}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">Tests Passed</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xl font-bold text-white">{detailedMission.attemptNumber || 1}</p>
                            <p className="text-xs text-gray-400 mt-1">Attempt</p>
                          </div>
                          <div className="text-center">
                            <p className={`text-xl font-bold ${detailedMission.submission.tabSwitchCount > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
                              {detailedMission.submission.tabSwitchCount || 0}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">Tab Switches</p>
                          </div>
                        </div>
                      )}
                    </motion.div>

                    {/* Mission Description / Task */}
                    {detailedMission.description && (
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20">
                            <BookOpen className="w-4 h-4 text-blue-400" />
                          </div>
                          Mission Task
                        </h3>
                        <div className="bg-[#0D0D0D]/50 border border-white/10 rounded-lg p-4">
                          <p className="text-sm text-gray-300 leading-relaxed">
                            {detailedMission.description}
                          </p>

                          {/* V2 Mission Metadata */}
                          {detailedMission.type === 'v2' && (detailedMission.bugType || detailedMission.sabotagedFile || detailedMission.timeLimit) && (
                            <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-3 gap-4 text-xs">
                              {detailedMission.bugType && (
                                <div>
                                  <span className="text-gray-400">Bug Type:</span>
                                  <span className="ml-2 text-white font-medium capitalize">{detailedMission.bugType.replace(/_/g, ' ')}</span>
                                </div>
                              )}
                              {detailedMission.sabotagedFile && (
                                <div>
                                  <span className="text-gray-400">File:</span>
                                  <span className="ml-2 text-white font-medium">{detailedMission.sabotagedFile}</span>
                                </div>
                              )}
                              {detailedMission.timeLimit && (
                                <div>
                                  <span className="text-gray-400">Time Limit:</span>
                                  <span className="ml-2 text-white font-medium">{detailedMission.timeLimit} min</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* V1 Submission Text */}
                    {detailedMission.type === 'v1' && detailedMission.submissionText && (
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20">
                            <FileCode className="w-4 h-4 text-purple-400" />
                          </div>
                          Submission
                        </h3>
                        <div className="bg-[#0D0D0D]/50 border border-white/10 rounded-lg p-4">
                          <div
                            className="text-sm text-gray-300 leading-relaxed prose prose-invert max-w-none"
                            dangerouslySetInnerHTML={{ __html: detailedMission.submissionText }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Submitted Code (V2 only) */}
                    {detailedMission.submission?.code && (
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20">
                            <FileCode className="w-4 h-4 text-purple-400" />
                          </div>
                          Submitted Code
                        </h3>
                        <div className="border border-white/10 rounded-lg overflow-hidden bg-[#0D0D0D]/50">
                          <Editor
                            height="400px"
                            language={detailedMission.submission.language || 'javascript'}
                            value={detailedMission.submission.code}
                            theme="vs-dark"
                            options={{
                              readOnly: true,
                              minimap: { enabled: false },
                              fontSize: 14,
                              lineNumbers: 'on',
                              scrollBeyondLastLine: false,
                              padding: { top: 16, bottom: 16 },
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Test Results (V2 only) */}
                    {detailedMission.submission && (
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20">
                            <TestTube className="w-4 h-4 text-blue-400" />
                          </div>
                          Test Results
                        </h3>

                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-3 mb-3">
                          <div className="bg-[#0D0D0D]/50 rounded-lg p-4 border border-white/10 text-center">
                            <div className="text-xs text-gray-400 mb-1">Tests Run</div>
                            <div className="text-2xl font-bold text-white">
                              {(detailedMission.submission.testsSucceeded || 0) + (detailedMission.submission.testsFailed || 0) || detailedMission.submission.testsRun || detailedMission.submission.testsTotal || 0}
                            </div>
                          </div>
                          <div className="bg-green-500/10 rounded-lg p-4 border border-green-500/30 text-center">
                            <div className="text-xs text-green-400 mb-1">Passed</div>
                            <div className="text-2xl font-bold text-green-400">
                              {detailedMission.submission.testsSucceeded}
                            </div>
                          </div>
                          <div className="bg-red-500/10 rounded-lg p-4 border border-red-500/30 text-center">
                            <div className="text-xs text-red-400 mb-1">Failed</div>
                            <div className="text-2xl font-bold text-red-400">
                              {detailedMission.submission.testsFailed}
                            </div>
                          </div>
                        </div>

                        {/* Individual Test Results */}
                        {detailedMission.submission.testDetails?.testResults && detailedMission.submission.testDetails.testResults.length > 0 && (
                          <div className="space-y-2 mb-3">
                            {detailedMission.submission.testDetails.testResults.map((test: any, idx: number) => (
                              <div
                                key={idx}
                                className={`rounded-lg p-3 border ${
                                  test.status === 'passed'
                                    ? 'bg-green-500/5 border-green-500/20'
                                    : 'bg-red-500/5 border-red-500/20'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-2 flex-1">
                                    {test.status === 'passed' ? (
                                      <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                                    ) : (
                                      <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <p className={`text-sm font-medium ${test.status === 'passed' ? 'text-green-400' : 'text-red-400'}`}>
                                        {test.name}
                                      </p>
                                      {test.errorMessage && (
                                        <pre className="text-xs text-gray-400 mt-1 overflow-x-auto whitespace-pre-wrap font-mono">
                                          {test.errorMessage}
                                        </pre>
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-xs text-gray-500">{test.duration}ms</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Test Output (Collapsible) */}
                        {detailedMission.submission.testOutput && (
                          <details className="bg-[#0D0D0D]/50 rounded-lg border border-white/10">
                            <summary className="p-4 cursor-pointer text-white font-medium hover:bg-white/5 transition-colors">
                              View Full Test Console Output
                            </summary>
                            <pre className="p-4 text-xs text-gray-300 overflow-x-auto border-t border-white/10 whitespace-pre-wrap bg-black/30 font-mono leading-relaxed">
                              {detailedMission.submission.testOutput}
                            </pre>
                          </details>
                        )}
                      </div>
                    )}

                    {/* AI Analysis */}
                    {detailedMission.analysis && (
                      <>
                        {/* Analysis Bars */}
                        {(detailedMission.analysis.codeQuality > 0 || detailedMission.analysis.efficiency > 0 ||
                          detailedMission.analysis.security > 0 || detailedMission.analysis.bestPractices > 0) && (
                          <div>
                            <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20">
                                <Sparkles className="w-4 h-4 text-purple-400" />
                              </div>
                              AI Analysis
                            </h3>
                            <div className="bg-[#0D0D0D]/50 border border-white/10 rounded-xl p-6 space-y-6">
                              {/* Grade Metrics - Top Section */}
                              <div>
                                <h4 className="text-sm font-semibold text-gray-300 mb-4">Detailed Grades</h4>
                                <div className="grid grid-cols-2 gap-6">
                                  <div className="space-y-4">
                                    {detailedMission.analysis.codeQuality > 0 && (
                                      <div>
                                        <div className="flex justify-between items-center mb-2">
                                          <span className="text-sm text-gray-400 flex items-center gap-2">
                                            <Code className="w-3.5 h-3.5" /> Code Quality
                                          </span>
                                          <span className="text-sm font-medium text-white">{detailedMission.analysis.codeQuality.toFixed(1)}/10</span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(detailedMission.analysis.codeQuality / 10) * 100}%` }}
                                            transition={{ duration: 0.8, ease: 'easeOut' }}
                                            className="h-full bg-purple-600 rounded-full"
                                          />
                                        </div>
                                      </div>
                                    )}
                                    {detailedMission.analysis.efficiency > 0 && (
                                      <div>
                                        <div className="flex justify-between items-center mb-2">
                                          <span className="text-sm text-gray-400 flex items-center gap-2">
                                            <Zap className="w-3.5 h-3.5" /> Efficiency
                                          </span>
                                          <span className="text-sm font-medium text-white">{detailedMission.analysis.efficiency.toFixed(1)}/10</span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(detailedMission.analysis.efficiency / 10) * 100}%` }}
                                            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.1 }}
                                            className="h-full bg-blue-500 rounded-full"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  <div className="space-y-4">
                                    {detailedMission.analysis.security > 0 && (
                                      <div>
                                        <div className="flex justify-between items-center mb-2">
                                          <span className="text-sm text-gray-400 flex items-center gap-2">
                                            <Shield className="w-3.5 h-3.5" /> Security
                                          </span>
                                          <span className="text-sm font-medium text-white">{detailedMission.analysis.security.toFixed(1)}/10</span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(detailedMission.analysis.security / 10) * 100}%` }}
                                            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.2 }}
                                            className="h-full bg-green-500 rounded-full"
                                          />
                                        </div>
                                      </div>
                                    )}
                                    {detailedMission.analysis.bestPractices > 0 && (
                                      <div>
                                        <div className="flex justify-between items-center mb-2">
                                          <span className="text-sm text-gray-400 flex items-center gap-2">
                                            <BookOpen className="w-3.5 h-3.5" /> Best Practices
                                          </span>
                                          <span className="text-sm font-medium text-white">{detailedMission.analysis.bestPractices.toFixed(1)}/10</span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(detailedMission.analysis.bestPractices / 10) * 100}%` }}
                                            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
                                            className="h-full bg-yellow-500 rounded-full"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Strengths & Improvements - Bottom Section in Parallel */}
                              {(detailedMission.analysis.strengths?.length > 0 || detailedMission.analysis.improvements?.length > 0) && (
                                <div className="border-t border-white/10 pt-6">
                                  <div className="grid grid-cols-2 gap-6">
                                    {/* Strengths */}
                                    {detailedMission.analysis.strengths?.length > 0 && (
                                      <div>
                                        <h4 className="text-sm font-semibold text-green-400 flex items-center gap-2 mb-3">
                                          <CheckCircle className="w-4 h-4" /> Strengths
                                        </h4>
                                        <ul className="space-y-2">
                                          {detailedMission.analysis.strengths.map((strength: string, idx: number) => (
                                            <motion.li
                                              key={idx}
                                              initial={{ opacity: 0, x: -10 }}
                                              animate={{ opacity: 1, x: 0 }}
                                              transition={{ delay: 0.6 + idx * 0.1 }}
                                              className="text-sm text-gray-300 flex items-start gap-2"
                                            >
                                              <span className="text-green-400 font-bold flex-shrink-0">•</span>
                                              <span>{strength}</span>
                                            </motion.li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {/* Improvements */}
                                    {detailedMission.analysis.improvements?.length > 0 && (
                                      <div>
                                        <h4 className="text-sm font-semibold text-yellow-400 flex items-center gap-2 mb-3">
                                          <AlertCircle className="w-4 h-4" /> Areas to Improve
                                        </h4>
                                        <ul className="space-y-2">
                                          {detailedMission.analysis.improvements.map((improvement: string, idx: number) => (
                                            <motion.li
                                              key={idx}
                                              initial={{ opacity: 0, x: -10 }}
                                              animate={{ opacity: 1, x: 0 }}
                                              transition={{ delay: 0.6 + idx * 0.1 }}
                                              className="text-sm text-gray-300 flex items-start gap-2"
                                            >
                                              <span className="text-yellow-400 font-bold flex-shrink-0">•</span>
                                              <span>{improvement}</span>
                                            </motion.li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* AI Feedback */}
                    {detailedMission.feedback && (
                      <div className="bg-[#0D0D0D]/50 border border-white/10 rounded-lg p-4">
                        <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" />
                          AI Feedback
                        </h3>
                        <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
                          {detailedMission.feedback}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Sticky Footer */}
                <div className="sticky bottom-0 flex items-center justify-end gap-3 p-6 border-t border-white/10 bg-[#1C1C1E]">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex items-center justify-center px-6 py-3 rounded-lg font-medium text-white bg-purple-600 hover:bg-purple-700 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CandidateMissions;
