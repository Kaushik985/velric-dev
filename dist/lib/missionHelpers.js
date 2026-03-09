"use strict";
// // lib/missionHelpers.ts
// export interface Mission {
//   id: string;
//   title: string;
//   description: string;
//   category: string;
//   difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
//   estimatedTime: string;
//   skills: string[];
//   tags: string[];
// }
Object.defineProperty(exports, "__esModule", { value: true });
exports.interestOptions = exports.mockMissions = void 0;
exports.filterMissionsByInterests = filterMissionsByInterests;
exports.getDifficultyColor = getDifficultyColor;
exports.tasksNeedIDE = tasksNeedIDE;
exports.detectMissionTypeFromTasks = detectMissionTypeFromTasks;
exports.getMissionType = getMissionType;
exports.missionNeedsIDE = missionNeedsIDE;
exports.determineUserType = determineUserType;
exports.isTechnicalMission = isTechnicalMission;
exports.isNonTechnicalMission = isNonTechnicalMission;
exports.getMissionDetailUrl = getMissionDetailUrl;
exports.mockMissions = [
    {
        id: '1',
        title: 'AI System Design',
        description: 'Tackle real-world architecture problems using LLMs and scalable backends.',
        category: 'AI/ML',
        difficulty: 'Advanced',
        estimatedTime: '4-6 hours',
        skills: ['Python', 'System Design', 'LLMs', 'Architecture'],
        tags: ['AI', 'Backend', 'Scalability']
    },
    {
        id: '2',
        title: 'Security & Auth in Modern Web',
        description: 'Secure apps with best practices around JWTs, OAuth2, and more.',
        category: 'Security',
        difficulty: 'Intermediate',
        estimatedTime: '3-4 hours',
        skills: ['JWT', 'OAuth2', 'Security', 'Authentication'],
        tags: ['Security', 'Web', 'Authentication']
    },
    {
        id: '3',
        title: 'Frontend Debugging Challenge',
        description: 'Identify and fix common bugs in React and TypeScript codebases.',
        category: 'Frontend',
        difficulty: 'Intermediate',
        estimatedTime: '2-3 hours',
        skills: ['React', 'TypeScript', 'Debugging', 'Testing'],
        tags: ['Frontend', 'React', 'Debugging']
    },
    {
        id: '4',
        title: 'Data Science Exploration',
        description: 'Analyze and visualize datasets to uncover hidden insights.',
        category: 'Data Science',
        difficulty: 'Beginner',
        estimatedTime: '3-5 hours',
        skills: ['Python', 'Pandas', 'Visualization', 'Statistics'],
        tags: ['Data Science', 'Analytics', 'Python']
    },
    {
        id: '5',
        title: 'Cloud Infrastructure Automation',
        description: 'Learn how to automate cloud infrastructure using Terraform and Kubernetes.',
        category: 'DevOps',
        difficulty: 'Advanced',
        estimatedTime: '5-7 hours',
        skills: ['Terraform', 'Kubernetes', 'AWS', 'Docker'],
        tags: ['DevOps', 'Cloud', 'Infrastructure']
    },
    {
        id: '6',
        title: 'Natural Language Processing',
        description: 'Build models to process and understand human language effectively.',
        category: 'AI/ML',
        difficulty: 'Intermediate',
        estimatedTime: '4-5 hours',
        skills: ['NLP', 'Python', 'Machine Learning', 'Text Processing'],
        tags: ['AI', 'NLP', 'Machine Learning']
    },
    {
        id: '7',
        title: 'Mobile App Performance Optimization',
        description: 'Improve app responsiveness and reduce battery consumption on mobile devices.',
        category: 'Mobile',
        difficulty: 'Advanced',
        estimatedTime: '4-6 hours',
        skills: ['React Native', 'Performance', 'Mobile', 'Optimization'],
        tags: ['Mobile', 'Performance', 'Optimization']
    },
    {
        id: '8',
        title: 'Machine Learning Model Deployment',
        description: 'Deploy scalable ML models with monitoring and version control.',
        category: 'AI/ML',
        difficulty: 'Advanced',
        estimatedTime: '5-8 hours',
        skills: ['MLOps', 'Docker', 'Monitoring', 'Deployment'],
        tags: ['ML', 'Deployment', 'MLOps']
    }
];
exports.interestOptions = [
    'Frontend Development',
    'Backend Development',
    'Full Stack Development',
    'Mobile Development',
    'Data Science',
    'Machine Learning',
    'AI/ML',
    'DevOps',
    'Cloud Computing',
    'Cybersecurity',
    'UI/UX Design',
    'Product Management',
    'System Design',
    'Database Design',
    'API Development'
];
function filterMissionsByInterests(interests) {
    if (interests.length === 0)
        return exports.mockMissions;
    return exports.mockMissions.filter(mission => interests.some(interest => mission.category.toLowerCase().includes(interest.toLowerCase()) ||
        mission.skills.some(skill => skill.toLowerCase().includes(interest.toLowerCase())) ||
        mission.tags.some(tag => tag.toLowerCase().includes(interest.toLowerCase()))));
}
function getDifficultyColor(difficulty) {
    switch (difficulty) {
        case 'Beginner':
            return 'text-green-400';
        case 'Intermediate':
            return 'text-yellow-400';
        case 'Advanced':
            return 'text-red-400';
        default:
            return 'text-gray-400';
    }
}
/**
 * Analyzes mission tasks to determine if they require an IDE (coding environment).
 * This function specifically checks if tasks involve writing, implementing, or debugging code.
 *
 * @param tasks - Array of task descriptions
 * @returns true if tasks require an IDE, false otherwise
 */
function tasksNeedIDE(tasks) {
    if (!tasks || tasks.length === 0) {
        return false; // No tasks means no IDE needed
    }
    const allTasksText = tasks.join(" ").toLowerCase();
    // Strong IDE indicators - tasks that explicitly require coding
    const ideRequiredKeywords = [
        "write code", "write a function", "write a class", "write a script",
        "implement", "implement a", "implement the", "code", "coding",
        "program", "programming", "develop", "develop a", "develop the",
        "build", "build a", "build the", "create api", "create endpoint",
        "create function", "create class", "create module", "create service",
        "debug", "debugging", "fix bug", "fix the bug", "fix bugs",
        "refactor", "refactoring", "optimize code", "optimize the code",
        "test code", "test the code", "unit test", "integration test",
        "deploy", "deployment", "compile", "run code", "execute code",
        "algorithm", "data structure", "design pattern", "architecture",
        "database query", "sql query", "api endpoint", "rest api",
        "graphql", "microservice", "container", "docker", "kubernetes",
        "repository", "git", "version control", "pull request", "merge",
        "ci/cd", "pipeline", "automation script", "shell script",
        "javascript", "python", "java", "typescript", "react", "node",
        "express", "django", "flask", "spring", "angular", "vue"
    ];
    // Non-IDE indicators - tasks that don't require coding
    const noIDEKeywords = [
        "write a", "draft", "create a plan", "strategy", "framework",
        "presentation", "report", "analysis", "research", "interview",
        "survey", "campaign", "launch", "marketing", "content",
        "social media", "blog", "article", "proposal", "roadmap",
        "kpi", "metrics", "dashboard", "analytics", "business case",
        "executive summary", "brief", "documentation", "process",
        "workflow", "alignment", "communication", "meeting", "workshop"
    ];
    // Count IDE-required keyword matches
    let ideScore = 0;
    let noIDEScore = 0;
    ideRequiredKeywords.forEach(keyword => {
        if (allTasksText.includes(keyword)) {
            ideScore++;
        }
    });
    noIDEKeywords.forEach(keyword => {
        if (allTasksText.includes(keyword)) {
            noIDEScore++;
        }
    });
    // If we have strong IDE indicators and they outweigh non-IDE indicators, IDE is needed
    if (ideScore > 0 && ideScore >= noIDEScore) {
        return true;
    }
    // If non-IDE indicators dominate, no IDE needed
    if (noIDEScore > ideScore) {
        return false;
    }
    // Default: no IDE needed if ambiguous
    return false;
}
/**
 * Detects if a mission is technical or non-technical based on its tasks.
 * This is useful when the mission type is not explicitly set.
 *
 * Technical indicators in tasks:
 * - Programming languages (code, implement, write code, develop, build, create API, etc.)
 * - Technical terms (algorithm, architecture, system design, database, API, deployment, etc.)
 * - Coding-related actions (write, implement, code, debug, test code, etc.)
 *
 * Non-technical indicators in tasks:
 * - Business/strategy terms (strategy, plan, analyze, research, report, presentation, etc.)
 * - Marketing/sales terms (campaign, launch, content, social media, etc.)
 * - Management terms (framework, process, stakeholder, alignment, etc.)
 */
function detectMissionTypeFromTasks(tasks) {
    if (!tasks || tasks.length === 0) {
        return "technical"; // Default to technical if no tasks
    }
    const allTasksText = tasks.join(" ").toLowerCase();
    // Technical indicators (strong signals)
    const technicalKeywords = [
        "code", "programming", "implement", "develop", "build", "create api",
        "write code", "algorithm", "architecture", "system design", "database",
        "deployment", "debug", "test code", "function", "class", "module",
        "repository", "git", "docker", "kubernetes", "aws", "cloud",
        "backend", "frontend", "full stack", "api endpoint", "rest api",
        "graphql", "sql", "query", "optimize code", "refactor", "framework",
        "library", "package", "npm", "pip", "compile", "runtime", "server",
        "client", "protocol", "http", "https", "authentication", "authorization",
        "encryption", "security", "testing", "unit test", "integration test",
        "ci/cd", "pipeline", "script", "automation", "infrastructure",
        "microservice", "container", "kubernetes", "terraform", "ansible",
        "javascript", "python", "java", "typescript", "react", "node",
        "express", "django", "flask", "spring", "angular", "vue", "next.js"
    ];
    // Non-technical indicators (strong signals)
    const nonTechnicalKeywords = [
        "write a", "draft", "create a plan", "strategy", "framework",
        "stakeholder", "presentation", "report", "analysis", "research",
        "interview", "survey", "campaign", "launch", "marketing",
        "content", "social media", "blog", "article", "proposal",
        "roadmap", "kpi", "metrics", "dashboard", "analytics",
        "business case", "executive summary", "brief", "documentation",
        "process", "workflow", "alignment", "communication", "meeting",
        "workshop", "training", "onboarding", "recruitment", "hiring",
        "budget", "financial", "cost", "revenue", "profit", "roi",
        "customer", "user research", "persona", "journey map",
        "go-to-market", "gtm", "product strategy", "market research"
    ];
    // Count matches
    let technicalScore = 0;
    let nonTechnicalScore = 0;
    technicalKeywords.forEach(keyword => {
        if (allTasksText.includes(keyword)) {
            technicalScore++;
        }
    });
    nonTechnicalKeywords.forEach(keyword => {
        if (allTasksText.includes(keyword)) {
            nonTechnicalScore++;
        }
    });
    // If we have strong technical signals, it's technical
    if (technicalScore > 0 && technicalScore >= nonTechnicalScore) {
        return "technical";
    }
    // If we have strong non-technical signals, it's non-technical
    if (nonTechnicalScore > technicalScore) {
        return "non-technical";
    }
    // Default to technical if ambiguous (most missions are technical)
    return "technical";
}
/**
 * Gets the mission type, either from the explicit type field or by detecting from tasks.
 * Also checks if IDE is needed based on tasks.
 */
function getMissionType(explicitType, tasks) {
    if (explicitType) {
        return explicitType;
    }
    if (tasks && tasks.length > 0) {
        return detectMissionTypeFromTasks(tasks);
    }
    return "technical"; // Default fallback
}
/**
 * Determines if a mission needs an IDE based on its explicit type.
 * IMPORTANT: Only returns true for explicitly "technical" missions.
 * No heuristics - the mission type field is the single source of truth.
 *
 * @param explicitType - Explicit mission type (must be set in database)
 * @returns true if type === "technical", false otherwise
 */
function missionNeedsIDE(explicitType) {
    // Only show IDE for explicitly technical missions
    // No heuristics, no fallbacks - type field is the source of truth
    return explicitType === "technical";
}
// ======================================
// Unified Mission System Helpers
// ======================================
// Technical industries that should receive code-based V2 missions
// These match the exact industry values from the survey
const TECHNICAL_INDUSTRIES = [
    'Technology & Software',
    'Artificial Intelligence & ML',
    'Data Science & Analytics',
    'IT Infrastructure',
    'Research & Development',
    'Quality Assurance', // QA engineers often write test code
];
/**
 * Industries that MUST use V1 (non-technical text-based) missions only
 * These fields do not benefit from V2 (technical blueprint) missions
 * V1 missions are specifically designed for these fields with inline data
 */
const FORCE_V1_ONLY_INDUSTRIES = [
    'Finance & Banking',
    'Finance',
    'Banking',
    'Marketing & Communications',
    'Marketing',
    'Product Management',
    'Education & Learning',
    'Education',
];
/**
 * Determines if a user should receive technical or non-technical missions
 * based on their industry from the survey.
 *
 * Also checks mission_focus for technical indicators as a fallback:
 * - If mission_focus contains technical domains (backend, frontend, full stack, etc.)
 *   and industry is ambiguous, classify as technical
 *
 * CRITICAL: Finance, Marketing, Product Management, and Education industries
 * are ALWAYS returned as 'non-technical' (V1 missions only), regardless of other factors
 *
 * @param industry - User's industry from survey
 * @param missionFocus - Optional: User's mission focus areas from survey
 * @returns 'technical' for V2 code missions, 'non-technical' for V1 text missions
 */
function determineUserType(industry, missionFocus) {
    // CRITICAL: Always return 'non-technical' for Finance, Marketing, Product Management, and Education
    // These fields ONLY use V1 (text-based missions) and should NOT trigger V2 (technical blueprint) missions
    if (industry) {
        const isForceV1Only = FORCE_V1_ONLY_INDUSTRIES.some(forceV1Industry => industry.toLowerCase().includes(forceV1Industry.toLowerCase()) ||
            forceV1Industry.toLowerCase().includes(industry.toLowerCase()));
        if (isForceV1Only) {
            console.log('[determineUserType] Industry is in FORCE_V1_ONLY list:', industry, '- Returning non-technical to prevent V2 generation');
            return 'non-technical';
        }
    }
    // If no industry specified, check mission_focus as fallback
    if (!industry) {
        if (missionFocus && Array.isArray(missionFocus) && missionFocus.length > 0) {
            // Check if mission_focus contains technical indicators
            const technicalFocusKeywords = [
                'backend', 'frontend', 'full stack', 'fullstack',
                'devops', 'infrastructure', 'mobile', 'data',
                'cloud', 'ai', 'machine learning', 'cybersecurity',
                'web3', 'blockchain', 'game development'
            ];
            const focusStr = missionFocus.join(' ').toLowerCase();
            const hasTechnicalFocus = technicalFocusKeywords.some(keyword => focusStr.includes(keyword));
            if (hasTechnicalFocus) {
                return 'technical';
            }
        }
        // Default to non-technical if no industry and no technical mission_focus
        return 'non-technical';
    }
    // Check if industry is explicitly technical
    const isTechnicalIndustry = TECHNICAL_INDUSTRIES.includes(industry);
    if (isTechnicalIndustry) {
        return 'technical';
    }
    // Additional check: If industry is ambiguous but mission_focus is technical, classify as technical
    // This handles edge cases like "Consulting & Services" with technical focus
    if (missionFocus && Array.isArray(missionFocus) && missionFocus.length > 0) {
        const technicalFocusKeywords = [
            'backend', 'frontend', 'full stack', 'fullstack',
            'devops', 'infrastructure', 'mobile', 'data',
            'cloud', 'ai', 'machine learning', 'cybersecurity',
            'web3', 'blockchain', 'game development'
        ];
        const focusStr = missionFocus.join(' ').toLowerCase();
        const hasTechnicalFocus = technicalFocusKeywords.some(keyword => focusStr.includes(keyword));
        if (hasTechnicalFocus) {
            return 'technical';
        }
    }
    return 'non-technical';
}
/**
 * Type guard to determine if a mission is a technical V2 mission
 * Checks for V2-specific fields like blueprint_id or sabotaged_code
 */
function isTechnicalMission(mission) {
    return ('blueprint_id' in mission ||
        'sabotaged_code' in mission ||
        'mutated_mission_id' in mission ||
        mission.mission_type === 'technical');
}
/**
 * Type guard to determine if a mission is a non-technical V1 mission
 */
function isNonTechnicalMission(mission) {
    return !isTechnicalMission(mission);
}
/**
 * Gets the appropriate mission detail URL based on mission type
 * Always returns the unified detail page that handles both V1 and V2 missions
 */
function getMissionDetailUrl(mission) {
    // Always go to unified detail page
    return `/missions/${mission.id}`;
}
