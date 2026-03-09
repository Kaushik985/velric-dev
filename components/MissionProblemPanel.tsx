import { useState } from 'react';
import { FileText, CheckCircle, Send, Lightbulb, AlertTriangle, Clock, Tag } from 'lucide-react';
import { StaticMission } from '@/data/staticMissions';

interface MissionProblemPanelProps {
  mission: StaticMission;
  tabSwitchCount?: number;
  activeTab?: 'description' | 'solution' | 'submission';
  onTabChange?: (tab: 'description' | 'solution' | 'submission') => void;
}

type TabType = 'description' | 'solution' | 'submission';

export default function MissionProblemPanel({ 
  mission, 
  tabSwitchCount = 0,
  activeTab: externalActiveTab,
  onTabChange
}: MissionProblemPanelProps) {
  const [internalActiveTab, setInternalActiveTab] = useState<TabType>('description');
  const activeTab = externalActiveTab !== undefined ? externalActiveTab : internalActiveTab;
  const setActiveTab = onTabChange || setInternalActiveTab;

  // Extract difficulty/tags from mission
  const difficulty = mission.difficulty || mission.level || 'Medium';
  const tags = [
    ...(mission.category ? [mission.category] : []),
    ...(mission.field ? [mission.field] : []),
  ].filter(Boolean);

  return (
    <div className="h-full flex flex-col text-white overflow-hidden">
      {/* Content - No tabs here, tabs are in parent */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'description' && (
          <div className="space-y-6">
            {/* Title and Tags */}
            <div>
              <h1 className="text-2xl font-semibold text-white mb-3">{mission.title}</h1>
              <div className="flex items-center gap-3 flex-wrap">
                {tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs rounded-lg font-medium"
                  >
                    {tag}
                  </span>
                ))}
                <span
                  className={`px-3 py-1 text-xs rounded-lg font-medium ${
                    difficulty.toLowerCase() === 'easy' || difficulty.toLowerCase() === 'beginner'
                      ? 'bg-green-500/20 border border-green-500/30 text-green-400'
                      : difficulty.toLowerCase() === 'medium' || difficulty.toLowerCase() === 'intermediate'
                      ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-400'
                      : 'bg-red-500/20 border border-red-500/30 text-red-400'
                  }`}
                >
                  {difficulty}
                </span>
                {mission.timeEstimate && (
                  <span className="flex items-center gap-1 text-xs text-gray-300">
                    <Clock className="w-3 h-3" />
                    {mission.timeEstimate}
                  </span>
                )}
              </div>
            </div>

            {/* Problem Description */}
            <div>
              <h2 className="text-lg font-semibold text-white mb-3">Problem</h2>
              <div className="text-gray-300 leading-relaxed space-y-4">
                {mission.description && (
                  <p className="whitespace-pre-wrap">{mission.description}</p>
                )}
                {mission.context && (
                  <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-lg">
                    <p className="text-sm text-gray-200 whitespace-pre-wrap">{mission.context}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Tasks */}
            {mission.tasks && mission.tasks.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-white mb-3">Your Tasks</h2>
                <ul className="space-y-2">
                  {mission.tasks.map((task, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-gray-200">
                      <span className="text-purple-400 mt-1">•</span>
                      <span>{task}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Objectives */}
            {mission.objectives && mission.objectives.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-white mb-3">Objectives</h2>
                <ul className="space-y-2">
                  {mission.objectives.map((objective, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-gray-300">
                      <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                      <span>{objective}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Resources */}
            {mission.resources && mission.resources.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-white mb-3">Resources</h2>
                <ul className="space-y-2">
                  {mission.resources.map((resource, idx) => (
                    <li key={idx} className="text-gray-400 text-sm">
                      • {resource}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Evaluation Metrics */}
            {mission.evaluationMetrics && mission.evaluationMetrics.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-white mb-3">Evaluation Criteria</h2>
                <ul className="space-y-2">
                  {mission.evaluationMetrics.map((metric, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-gray-200">
                      <span className="text-purple-400 mt-1">•</span>
                      <span>{metric}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Tab Switch Warning */}
            {tabSwitchCount > 0 && (
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-yellow-400 text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? 'es' : ''} detected
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'solution' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white mb-3">Solution Guidelines</h2>
            <div className="text-gray-300 space-y-4">
              <p className="text-sm text-gray-400">
                Your solution will be evaluated based on the criteria listed in the Description tab.
              </p>
              {mission.evaluationMetrics && mission.evaluationMetrics.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-white mb-2">Focus Areas:</h3>
                  <ul className="space-y-1 text-sm">
                    {mission.evaluationMetrics.map((metric, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-cyan-400">•</span>
                        <span>{metric}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'submission' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white mb-3">Submission Instructions</h2>
            <div className="text-gray-300 space-y-4 text-sm">
              <p>
                Write your solution in the code editor on the right. You can:
              </p>
              <ul className="space-y-2 ml-4">
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  <span>Test your code using the "Run" button</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  <span>Use custom test input to verify your solution</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-cyan-400">•</span>
                  <span>Submit when you're ready for evaluation</span>
                </li>
              </ul>
              <div className="bg-[#252526] p-4 rounded-lg border border-gray-700 mt-4">
                <p className="text-yellow-400 text-xs font-semibold mb-2">⚠️ Important:</p>
                <ul className="space-y-1 text-xs text-gray-400">
                  <li>• Copy/paste is disabled</li>
                  <li>• Tab switches are tracked</li>
                  <li>• Your code is auto-saved locally</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
