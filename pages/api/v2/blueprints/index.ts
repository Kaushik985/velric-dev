/**
 * Blueprints API
 * GET /api/v2/blueprints - List all blueprints
 *
 * Query params:
 * - category: Filter by category (backend, frontend, devops, mobile, data)
 * - difficulty: Filter by difficulty (beginner, intermediate, advanced)
 * - language: Filter by programming language
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import {
  getAllBlueprints,
  getBlueprintsByCategory,
  getBlueprintsByDifficulty,
  getBlueprintCountByCategory,
} from '@/lib/blueprintClient';
import { Blueprint, BlueprintCategory, Difficulty } from '@/types/blueprint';

interface BlueprintListItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: BlueprintCategory;
  subcategory?: string;
  language: string;
  framework?: string;
  difficulty: Difficulty;
  skills: string[];
  expectedTestCount: number;
}

interface BlueprintsResponse {
  success: boolean;
  blueprints?: BlueprintListItem[];
  counts?: Record<BlueprintCategory, number>;
  total?: number;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<BlueprintsResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use GET.',
    });
  }

  try {
    const { category, difficulty, language } = req.query;

    let blueprints: Blueprint[];

    // Apply filters
    if (category && isValidCategory(category as string)) {
      blueprints = await getBlueprintsByCategory(category as BlueprintCategory);
    } else if (difficulty && isValidDifficulty(difficulty as string)) {
      blueprints = await getBlueprintsByDifficulty(difficulty as Difficulty);
    } else {
      blueprints = await getAllBlueprints();
    }

    // Filter by language if specified
    if (language && typeof language === 'string') {
      blueprints = blueprints.filter(
        (bp) => bp.language.toLowerCase() === language.toLowerCase()
      );
    }

    // Get counts for sidebar/filters
    const counts = await getBlueprintCountByCategory();

    // Transform to list items (hide code details)
    const blueprintList: BlueprintListItem[] = blueprints.map((bp) => ({
      id: bp.id,
      name: bp.name,
      slug: bp.slug,
      description: bp.description,
      category: bp.category,
      subcategory: bp.subcategory,
      language: bp.language,
      framework: bp.framework,
      difficulty: bp.difficulty,
      skills: bp.skills,
      expectedTestCount: bp.expectedTestCount,
    }));

    return res.status(200).json({
      success: true,
      blueprints: blueprintList,
      counts,
      total: blueprintList.length,
    });

  } catch (error: any) {
    console.error('[BlueprintsAPI] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch blueprints',
    });
  }
}

/**
 * Validate category
 */
function isValidCategory(category: string): boolean {
  const validCategories: BlueprintCategory[] = ['backend', 'frontend', 'devops', 'mobile', 'data'];
  return validCategories.includes(category as BlueprintCategory);
}

/**
 * Validate difficulty
 */
function isValidDifficulty(difficulty: string): boolean {
  const validDifficulties: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
  return validDifficulties.includes(difficulty as Difficulty);
}
