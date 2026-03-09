/**
 * AI Search Validation Utility
 * 
 * This utility helps validate and understand how job/role descriptions are parsed
 * into search criteria for the AI candidate matching system.
 * 
 * CRITICAL PRINCIPLE:
 * When a user mentions a job ROLE (marketing person, frontend dev, etc.), that is the PRIMARY
 * criterion. Company/product type descriptors (tech, fintech, healthcare) are SECONDARY context.
 */

/**
 * Mapping of common non-technical roles to mission_focus values
 * Used to ensure roles like "marketing person" map to correct search criteria
 */
export const NON_TECHNICAL_ROLES: Record<string, string> = {
  // Marketing roles
  "marketing": "Marketing",
  "marketing person": "Marketing",
  "marketing professional": "Marketing",
  "marketer": "Marketing",
  "content marketer": "Marketing",
  "growth marketer": "Marketing",
  "digital marketer": "Marketing",
  
  // Sales roles
  "sales": "Sales",
  "sales person": "Sales",
  "sales professional": "Sales",
  "salesperson": "Sales",
  "sales executive": "Sales",
  
  // Product Management
  "product manager": "Product Management",
  "pm": "Product Management",
  "product management": "Product Management",
  
  // Business Development
  "business development": "Business Development",
  "business dev": "Business Development",
  "bd": "Business Development",
  
  // HR/Recruiting
  "recruiter": "Recruiting",
  "hr": "HR",
  "human resources": "HR",
  
  // Operations
  "operations": "Operations",
  "operations manager": "Operations",
  
  // Design roles
  "designer": "Design",
  "graphic designer": "Design",
  "ui designer": "User Experience Design",
  "ux designer": "User Experience Design",
  "ux/ui designer": "User Experience Design",
  
  // Data/Analytics (non-technical)
  "analyst": "Data Analysis",
  "data analyst": "Data Analysis",
  "business analyst": "Business Analysis",
  
  // Finance
  "accountant": "Accounting",
  "finance": "Finance",
  "financial analyst": "Finance",
  
  // Healthcare
  "healthcare": "Healthcare",
  "healthcare professional": "Healthcare",
  "healthcare operations": "Healthcare Operations",
  "health analyst": "Health Data & Analytics",
  "medical researcher": "Medical Research (Non-clinical)",
  "compliance officer": "Healthcare Compliance & Policy",
  "healthtech": "HealthTech Product & Implementation",
  "medical sales": "Medical Sales & Partnerships",
};

/**
 * Mapping of technical role abbreviations to full names
 * Used to expand "swe" -> "Software Engineering", etc.
 */
export const TECHNICAL_ROLES: Record<string, string> = {
  "swe": "Software Engineering",
  "software engineer": "Software Engineering",
  "fe": "Frontend Development",
  "frontend": "Frontend Development",
  "frontend dev": "Frontend Development",
  "frontend developer": "Frontend Development",
  "be": "Backend Development",
  "backend": "Backend Development",
  "backend dev": "Backend Development",
  "backend developer": "Backend Development",
  "ml": "Machine Learning",
  "ml engineer": "Machine Learning",
  "machine learning": "Machine Learning",
  "data scientist": "Data Science",
  "ds": "Data Science",
  "ai": "Artificial Intelligence",
  "ai engineer": "Artificial Intelligence",
  "devops": "DevOps",
  "devops engineer": "DevOps",
  "qa": "Quality Assurance",
  "qa engineer": "Quality Assurance",
  "quality assurance": "Quality Assurance",
  "tester": "Quality Assurance",
  "full stack": "Full Stack Development",
  "full stack dev": "Full Stack Development",
  "full stack developer": "Full Stack Development",
  "cloud engineer": "Cloud Engineering",
  "security engineer": "Security Engineering",
  "systems engineer": "Systems Engineering",
};

/**
 * Industry keywords that should be IGNORED in mission_focus mapping
 * These are context descriptors, not roles
 * 
 * E.g., "marketing person for tech product":
 * - "marketing person" = role -> mission_focus: ["Marketing"]
 * - "tech product" = industry context -> DO NOT add to mission_focus
 */
export const INDUSTRY_CONTEXT_KEYWORDS = [
  "tech",
  "technology",
  "fintech",
  "healthcare",
  "health",
  "finance",
  "financial",
  "ecommerce",
  "e-commerce",
  "saas",
  "startup",
  "enterprise",
  "retail",
  "manufacturing",
  "logistics",
  "education",
  "government",
  "nonprofit",
];

/**
 * Validates and documents how a prompt is parsed
 * Returns explanation of what each part maps to
 */
export interface PromptAnalysis {
  originalPrompt: string;
  roleIdentified: string | null;
  rolesExtracted: string[];
  industryContext: string[];
  expectedMissionFocus: string[];
  expectedIndustries: string[];
  expectedSkills: string[];
  explanation: string;
  warnings: string[];
}

/**
 * Analyze how a prompt will be parsed by the AI search system
 * This helps debug and understand the search behavior
 */
export function analyzePrompt(prompt: string): PromptAnalysis {
  const analysis: PromptAnalysis = {
    originalPrompt: prompt,
    roleIdentified: null,
    rolesExtracted: [],
    industryContext: [],
    expectedMissionFocus: [],
    expectedIndustries: [],
    expectedSkills: [],
    explanation: "",
    warnings: [],
  };

  const lowerPrompt = prompt.toLowerCase();
  const words = lowerPrompt.split(/\s+/);

  // Check for non-technical roles
  for (const [rolePattern, roleValue] of Object.entries(NON_TECHNICAL_ROLES)) {
    if (lowerPrompt.includes(rolePattern)) {
      analysis.rolesExtracted.push(rolePattern);
      analysis.expectedMissionFocus.push(roleValue);
      analysis.roleIdentified = rolePattern;
    }
  }

  // Check for technical roles
  for (const [rolePattern, roleValue] of Object.entries(TECHNICAL_ROLES)) {
    if (lowerPrompt.includes(rolePattern)) {
      analysis.rolesExtracted.push(rolePattern);
      analysis.expectedMissionFocus.push(roleValue);
      analysis.roleIdentified = rolePattern;
    }
  }

  // Check for industry context keywords
  for (const industry of INDUSTRY_CONTEXT_KEYWORDS) {
    if (lowerPrompt.includes(industry)) {
      analysis.industryContext.push(industry);
      // Only add to industries if explicitly asked for industry (words like "in", "for", "sector", etc.)
      const industryPatterns = [
        `in ${industry}`,
        `for ${industry}`,
        `${industry} industry`,
        `${industry} sector`,
      ];
      
      if (industryPatterns.some(pattern => lowerPrompt.includes(pattern))) {
        // Could be an industry request, but be cautious
        if (!lowerPrompt.includes("for " + industry + " product")) {
          analysis.expectedIndustries.push(industry);
        }
      }
    }
  }

  // Build explanation
  if (analysis.rolesExtracted.length > 0) {
    analysis.explanation = `Role identified: ${analysis.rolesExtracted.join(", ")}. `;
    if (analysis.expectedMissionFocus.length > 0) {
      analysis.explanation += `Will search for mission_focus: [${analysis.expectedMissionFocus.map(m => `"${m}"`).join(", ")}]. `;
    }
  }

  if (analysis.industryContext.length > 0) {
    analysis.explanation += `Company context detected: ${analysis.industryContext.join(", ")}. `;
    if (analysis.expectedIndustries.length > 0) {
      analysis.explanation += `Industries to match: [${analysis.expectedIndustries.join(", ")}]. `;
    } else {
      analysis.explanation += `(Used as context, not as search filter). `;
    }
  }

  // Generate warnings
  if (analysis.rolesExtracted.length === 0 && analysis.industryContext.length > 0) {
    analysis.warnings.push(
      "No specific role detected. Search may return candidates from the industry context instead of a specific role. " +
      "Try being more specific: e.g., 'need a marketing person for fintech' instead of just 'fintech'."
    );
  }

  if (analysis.rolesExtracted.length > 1) {
    analysis.warnings.push(
      `Multiple roles detected: ${analysis.rolesExtracted.join(", ")}. ` +
      "This will search for candidates matching ANY of these roles. If you want multiple specific people, " +
      "try separate searches."
    );
  }

  return analysis;
}

/**
 * Example test cases for prompt analysis
 */
export const PROMPT_EXAMPLES: Array<{
  prompt: string;
  expectedRoles: string[];
  expectedMissionFocus: string[];
  expectedIndustries: string[];
  reason: string;
}> = [
  {
    prompt: "We need a marketing person for our tech product",
    expectedRoles: ["marketing person"],
    expectedMissionFocus: ["Marketing"],
    expectedIndustries: [],
    reason: "Role = Marketing. 'tech product' is company context, not a search filter.",
  },
  {
    prompt: "Find a frontend developer",
    expectedRoles: ["frontend developer"],
    expectedMissionFocus: ["Frontend Development"],
    expectedIndustries: [],
    reason: "Clear role identification. No industry mentioned.",
  },
  {
    prompt: "Data scientist in healthcare industry",
    expectedRoles: ["data scientist"],
    expectedMissionFocus: ["Data Science"],
    expectedIndustries: ["healthcare"],
    reason: "Role + explicit industry request.",
  },
  {
    prompt: "Backend engineer for fintech",
    expectedRoles: ["backend engineer"],
    expectedMissionFocus: ["Backend Development"],
    expectedIndustries: [],
    reason: "Role identified. 'fintech' is context, not a filter (unless explicitly asked for).",
  },
  {
    prompt: "Product manager with AI experience",
    expectedRoles: ["product manager"],
    expectedMissionFocus: ["Product Management"],
    expectedIndustries: [],
    reason: "Role = Product Manager. AI is mentioned as experience/skill context.",
  },
];

/**
 * Validate that search criteria matches expected behavior
 */
export function validateSearchCriteria(
  searchCriteria: any,
  expectedMissionFocus: string[],
  expectedIndustries: string[],
): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];

  // Check mission_focus
  if (expectedMissionFocus.length > 0) {
    if (!searchCriteria.mission_focus || searchCriteria.mission_focus.length === 0) {
      issues.push(`Expected mission_focus: [${expectedMissionFocus.join(", ")}], but got empty`);
    } else {
      const missionMatches = expectedMissionFocus.every((expected: string) =>
        searchCriteria.mission_focus.some((actual: string) =>
          actual.toLowerCase().includes(expected.toLowerCase())
        )
      );
      if (!missionMatches) {
        issues.push(
          `mission_focus mismatch. Expected: [${expectedMissionFocus.join(", ")}], ` +
          `Got: [${(searchCriteria.mission_focus || []).join(", ")}]`
        );
      }
    }
  }

  // Check industries
  if (expectedIndustries.length > 0) {
    if (!searchCriteria.industries || searchCriteria.industries.length === 0) {
      issues.push(`Expected industries filter, but got none`);
    }
  } else if (searchCriteria.industries && searchCriteria.industries.length > 0) {
    // Industries should be empty if not explicitly requested
    issues.push(
      `Industries filter should be empty (industry was context, not a request), ` +
      `but got: [${searchCriteria.industries.join(", ")}]`
    );
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}
