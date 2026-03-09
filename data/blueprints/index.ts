/**
 * Blueprint Library Index
 * Exports all gold blueprints for the V2 mutation system
 */

import { Blueprint, isTechnicalMission, isNonTechnicalMission } from '@/types/blueprint';

// Backend blueprints
import { expressAuthMiddleware } from './backend/express-auth-middleware';
import { nodeRateLimiter } from './backend/node-rate-limiter';
import { asyncQueueProcessor } from './backend/async-queue-processor';
import { lruCache } from './backend/lru-cache';
import { sqlQueryBuilder } from './backend/sql-query-builder';
import { slidingWindowRateLimiter } from './backend/sliding-window-rate-limiter';
import { oauth2TokenRefresh } from './backend/oauth2-token-refresh';

// Frontend blueprints
import { reactUseEffectFetcher } from './frontend/react-useeffect-fetcher';
import { vanillaFormValidator } from './frontend/vanilla-form-validator';
import { debouncedSearch } from './frontend/debounced-search';
import { formStateMachine } from './frontend/form-state-machine';
import { virtualListRenderer } from './frontend/virtual-list-renderer';

// DevOps blueprints
import { githubActionCI } from './devops/github-action-ci';

// Healthcare blueprints (non-technical)
import { hipaaComplianceQuiz } from './healthcare/hipaa-compliance-quiz';
import { patientSafetyCaseStudy } from './healthcare/patient-safety-case-study';
import { patientCommunication } from './healthcare/patient-communication';

// Finance blueprints (non-technical)
import { amlComplianceQuiz } from './finance/aml-compliance-quiz';
import { creditRiskCaseStudy } from './finance/credit-risk-case-study';
import { investmentMemo } from './finance/investment-memo';

/**
 * All available blueprints (technical + non-technical)
 */
export const allBlueprints: Blueprint[] = [
  // Backend - Original
  expressAuthMiddleware,
  nodeRateLimiter,
  // Backend - New (Harder)
  asyncQueueProcessor,
  lruCache,
  sqlQueryBuilder,
  slidingWindowRateLimiter,
  oauth2TokenRefresh,
  // Frontend - Original
  reactUseEffectFetcher,
  vanillaFormValidator,
  // Frontend - New (Harder)
  debouncedSearch,
  formStateMachine,
  virtualListRenderer,
  // DevOps
  githubActionCI,
  // Healthcare (non-technical)
  hipaaComplianceQuiz,
  patientSafetyCaseStudy,
  patientCommunication,
  // Finance (non-technical)
  amlComplianceQuiz,
  creditRiskCaseStudy,
  investmentMemo,
];

/**
 * Technical blueprints only (code-based missions)
 */
export const technicalBlueprints: Blueprint[] = allBlueprints.filter(
  (bp) => isTechnicalMission(bp)
);

/**
 * Non-technical blueprints only (case studies, quizzes, written responses)
 */
export const nonTechnicalBlueprints: Blueprint[] = allBlueprints.filter(
  (bp) => isNonTechnicalMission(bp)
);

/**
 * Blueprints organized by category
 */
export const blueprintsByCategory = {
  // Technical categories
  backend: [
    expressAuthMiddleware,
    nodeRateLimiter,
    asyncQueueProcessor,
    lruCache,
    sqlQueryBuilder,
    slidingWindowRateLimiter,
    oauth2TokenRefresh,
  ],
  frontend: [
    reactUseEffectFetcher,
    vanillaFormValidator,
    debouncedSearch,
    formStateMachine,
    virtualListRenderer,
  ],
  devops: [githubActionCI],
  mobile: [] as Blueprint[],
  data: [] as Blueprint[],
  // Non-technical categories
  healthcare: [
    hipaaComplianceQuiz,
    patientSafetyCaseStudy,
    patientCommunication,
  ],
  finance: [
    amlComplianceQuiz,
    creditRiskCaseStudy,
    investmentMemo,
  ],
  marketing: [] as Blueprint[],
  general_professional: [] as Blueprint[],
};

/**
 * Blueprints organized by difficulty
 */
export const blueprintsByDifficulty = {
  beginner: [
    nodeRateLimiter,
    reactUseEffectFetcher,
    vanillaFormValidator,
    githubActionCI,
    patientCommunication, // Non-technical
  ],
  intermediate: [
    expressAuthMiddleware,
    lruCache,
    sqlQueryBuilder,
    debouncedSearch,
    formStateMachine,
    hipaaComplianceQuiz, // Non-technical
    amlComplianceQuiz, // Non-technical
    patientSafetyCaseStudy, // Non-technical
    creditRiskCaseStudy, // Non-technical
    investmentMemo, // Non-technical
  ],
  advanced: [
    asyncQueueProcessor,
    slidingWindowRateLimiter,
    oauth2TokenRefresh,
    virtualListRenderer,
  ],
};

/**
 * Get blueprint by slug
 */
export function getBlueprintBySlug(slug: string): Blueprint | undefined {
  return allBlueprints.find((bp) => bp.slug === slug);
}

/**
 * Get blueprint by ID
 */
export function getBlueprintById(id: string): Blueprint | undefined {
  return allBlueprints.find((bp) => bp.id === id);
}

/**
 * Get random blueprint with optional filters
 */
export function getRandomBlueprint(filters?: {
  category?: Blueprint['category'];
  difficulty?: Blueprint['difficulty'];
  framework?: string;
  missionType?: Blueprint['missionType'];
}): Blueprint | undefined {
  let filtered = [...allBlueprints];

  if (filters?.category) {
    filtered = filtered.filter((bp) => bp.category === filters.category);
  }

  if (filters?.difficulty) {
    filtered = filtered.filter((bp) => bp.difficulty === filters.difficulty);
  }

  if (filters?.framework) {
    filtered = filtered.filter((bp) => bp.framework === filters.framework);
  }

  if (filters?.missionType) {
    filtered = filtered.filter((bp) => bp.missionType === filters.missionType);
  }

  if (filtered.length === 0) return undefined;

  const randomIndex = Math.floor(Math.random() * filtered.length);
  return filtered[randomIndex];
}

/**
 * Get blueprints appropriate for a user's industry
 * Technical industries get code-based missions, others get non-technical
 */
export function getBlueprintsForIndustry(industry: string): Blueprint[] {
  const technicalIndustries = [
    'Technology & Software',
    'Engineering',
    'Data Science & Analytics',
  ];

  if (technicalIndustries.includes(industry)) {
    return technicalBlueprints;
  }

  // Map industry to category for non-technical
  const industryToCategoryMap: Record<string, Blueprint['category'][]> = {
    'Healthcare & Medical': ['healthcare'],
    'Finance & Banking': ['finance'],
    'Marketing & Communications': ['marketing'],
  };

  const categories = industryToCategoryMap[industry];
  if (categories && categories.length > 0) {
    return allBlueprints.filter((bp) => categories.includes(bp.category));
  }

  // Default to general professional or all non-technical
  return nonTechnicalBlueprints;
}

// Re-export individual blueprints
export {
  // Backend
  expressAuthMiddleware,
  nodeRateLimiter,
  asyncQueueProcessor,
  lruCache,
  sqlQueryBuilder,
  slidingWindowRateLimiter,
  oauth2TokenRefresh,
  // Frontend
  reactUseEffectFetcher,
  vanillaFormValidator,
  debouncedSearch,
  formStateMachine,
  virtualListRenderer,
  // DevOps
  githubActionCI,
  // Healthcare (non-technical)
  hipaaComplianceQuiz,
  patientSafetyCaseStudy,
  patientCommunication,
  // Finance (non-technical)
  amlComplianceQuiz,
  creditRiskCaseStudy,
  investmentMemo,
};
