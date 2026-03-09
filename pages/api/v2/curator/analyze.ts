/**
 * Blueprint Analyzer API
 * POST /api/v2/curator/analyze
 *
 * Helps curators create blueprints by analyzing code and suggesting concepts/errors
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getClaudeClient } from '@/lib/claudeClient';
import { buildBlueprintAnalyzerPrompt } from '@/lib/curatorPrompts';

interface AnalyzeRequest {
  code: string;
  language: string;
  testCode?: string;
}

interface AnalyzeResponse {
  success: boolean;
  suggestions?: {
    concept: {
      name: string;
      description: string;
      learningObjectives: string[];
    };
    suggestedErrors: Array<{
      targetError: string;
      errorPattern: string;
      breakingStrategy: string;
      difficulty: string;
      reasoning: string;
    }>;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AnalyzeResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  // Authenticate (only admins/curators should access this)
  const user = await withAuth(req, res);
  if (!user) return;

  // TODO: Add role check - only admins/curators
  // if (user.role !== 'admin' && user.role !== 'curator') {
  //   return res.status(403).json({ success: false, error: 'Access denied' });
  // }

  const { code, language, testCode } = req.body as AnalyzeRequest;

  if (!code || !language) {
    return res.status(400).json({
      success: false,
      error: 'Code and language are required'
    });
  }

  try {
    console.log('[CuratorAnalyze] Analyzing code:', { language, codeLength: code.length });

    const claude = getClaudeClient();
    if (!claude) {
      return res.status(500).json({
        success: false,
        error: 'AI service not configured'
      });
    }

    const prompt = buildBlueprintAnalyzerPrompt(code, language);

    const response = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929', // Fast and accurate
      max_tokens: 2000,
      temperature: 0.7,
      messages: [{
        role: 'user',
        content: prompt
      }]
    });

    const textBlock = response.content.find(block => block.type === 'text');
    const content = textBlock && 'text' in textBlock ? textBlock.text : null;

    if (!content) {
      throw new Error('Empty response from AI');
    }

    console.log('[CuratorAnalyze] Received response from AI');

    // Parse JSON response (remove code fences if present)
    const cleanedContent = content.replace(/```json\n?|\n?```/g, '').trim();
    const suggestions = JSON.parse(cleanedContent);

    console.log('[CuratorAnalyze] Suggestions:', {
      concept: suggestions.concept.name,
      errorCount: suggestions.suggestedErrors.length
    });

    return res.status(200).json({
      success: true,
      suggestions
    });

  } catch (error: any) {
    console.error('[CuratorAnalyze] Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to analyze code'
    });
  }
}
