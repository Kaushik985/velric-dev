"use strict";
/**
 * Blueprint Client
 * Database operations for the V2 Blueprint System
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapMissionFocusToCategories = mapMissionFocusToCategories;
exports.getAllBlueprints = getAllBlueprints;
exports.getBlueprintById = getBlueprintById;
exports.getBlueprintBySlug = getBlueprintBySlug;
exports.getBlueprintsByCategory = getBlueprintsByCategory;
exports.getBlueprintsByDifficulty = getBlueprintsByDifficulty;
exports.getRandomBlueprint = getRandomBlueprint;
exports.getMultipleRandomBlueprints = getMultipleRandomBlueprints;
exports.insertBlueprint = insertBlueprint;
exports.upsertBlueprint = upsertBlueprint;
exports.updateBlueprint = updateBlueprint;
exports.deactivateBlueprint = deactivateBlueprint;
exports.deleteBlueprint = deleteBlueprint;
exports.seedAllBlueprints = seedAllBlueprints;
exports.getBlueprintCountByCategory = getBlueprintCountByCategory;
exports.getBlueprintCount = getBlueprintCount;
const pooledServiceClient_1 = require("@/lib/pooledServiceClient");
const pooledAnonClient_1 = require("@/lib/pooledAnonClient");
const blueprint_1 = require("@/types/blueprint");
/**
 * Score a blueprint based on how well it matches user's survey data
 * Higher score = better match
 */
function scoreBlueprintForUser(blueprint, surveyData) {
    let score = 0;
    // Difficulty match (CRITICAL): +20 if exact match, +10 if adjacent
    if (blueprint.difficulty === surveyData.level) {
        score += 20;
    }
    else {
        // Adjacent difficulty (e.g., intermediate user can do beginner or advanced)
        const difficultyOrder = ['beginner', 'intermediate', 'advanced'];
        const blueprintIdx = difficultyOrder.indexOf(blueprint.difficulty);
        const userIdx = difficultyOrder.indexOf(surveyData.level);
        if (Math.abs(blueprintIdx - userIdx) === 1) {
            score += 10; // Adjacent difficulty
        }
    }
    // Category matches mission_focus: +10 per match
    const missionFocusLower = surveyData.missionFocus.map(f => f.toLowerCase());
    if (missionFocusLower.some(focus => {
        if (focus.includes('backend') && blueprint.category === 'backend')
            return true;
        if (focus.includes('frontend') && blueprint.category === 'frontend')
            return true;
        if (focus.includes('full') && ['backend', 'frontend'].includes(blueprint.category))
            return true;
        if ((focus.includes('data') || focus.includes('analytics') || focus.includes('data science')) && blueprint.category === 'data')
            return true;
        if (focus.includes('devops') && blueprint.category === 'devops')
            return true;
        if (focus.includes('mobile') && blueprint.category === 'mobile')
            return true;
        // Machine Learning & AI - map to data category
        if ((focus.includes('machine learning') || focus.includes('ml') || focus.includes('artificial intelligence') || focus.includes('ai')) && blueprint.category === 'data')
            return true;
        // IoT - map to backend
        if ((focus.includes('iot') || focus.includes('internet of things') || focus.includes('embedded')) && blueprint.category === 'backend')
            return true;
        // Blockchain/Web3 - map to backend
        if ((focus.includes('blockchain') || focus.includes('web3') || focus.includes('crypto') || focus.includes('smart contract')) && blueprint.category === 'backend')
            return true;
        // Security - map to backend
        if ((focus.includes('security') || focus.includes('cybersecurity') || focus.includes('cyber security')) && blueprint.category === 'backend')
            return true;
        // Architecture - map to backend
        if ((focus.includes('architecture') || focus.includes('system design') || focus.includes('software architecture')) && blueprint.category === 'backend')
            return true;
        return false;
    })) {
        score += 10;
    }
    // Skills overlap: +3 per matching skill
    if (surveyData.strengthAreas && surveyData.strengthAreas.length > 0) {
        const strengthsLower = surveyData.strengthAreas.map(s => s.toLowerCase());
        const skillMatches = blueprint.skills.filter(skill => strengthsLower.some(strength => strength.includes(skill.toLowerCase()) || skill.toLowerCase().includes(strength))).length;
        score += skillMatches * 3;
    }
    // Industry match: +5 if blueprint's industries include user's industry
    if (surveyData.industry && blueprint.industries) {
        const industryLower = surveyData.industry.toLowerCase();
        if (blueprint.industries.some(ind => ind.toLowerCase().includes(industryLower) || industryLower.includes(ind.toLowerCase()))) {
            score += 5;
        }
    }
    return score;
}
/**
 * Map user's mission_focus strings to blueprint categories
 * e.g., "Frontend Development (React, Vue, Angular)" → "frontend"
 */
function mapMissionFocusToCategories(missionFocus) {
    const categories = [];
    for (const focus of missionFocus) {
        const focusLower = focus.toLowerCase();
        // Web Development (Frontend / Backend)
        if (focusLower.includes('web development') || focusLower.includes('web dev')) {
            // Check if it mentions frontend or backend specifically
            if (focusLower.includes('frontend') || focusLower.includes('front end')) {
                if (!categories.includes('frontend'))
                    categories.push('frontend');
            }
            if (focusLower.includes('backend') || focusLower.includes('back end')) {
                if (!categories.includes('backend'))
                    categories.push('backend');
            }
            // If it's just "Web Development" without specifying, include both
            if (!focusLower.includes('frontend') && !focusLower.includes('backend')) {
                if (!categories.includes('frontend'))
                    categories.push('frontend');
                if (!categories.includes('backend'))
                    categories.push('backend');
            }
        }
        if (focusLower.includes('frontend') || focusLower.includes('front end')) {
            if (!categories.includes('frontend'))
                categories.push('frontend');
        }
        if (focusLower.includes('backend') || focusLower.includes('back end')) {
            if (!categories.includes('backend'))
                categories.push('backend');
        }
        if (focusLower.includes('full stack') || focusLower.includes('fullstack')) {
            // Full stack = both frontend and backend
            if (!categories.includes('frontend'))
                categories.push('frontend');
            if (!categories.includes('backend'))
                categories.push('backend');
        }
        if (focusLower.includes('data') || focusLower.includes('analytics') || focusLower.includes('data science')) {
            if (!categories.includes('data'))
                categories.push('data');
        }
        if (focusLower.includes('devops') || focusLower.includes('infrastructure')) {
            if (!categories.includes('devops'))
                categories.push('devops');
        }
        if (focusLower.includes('mobile')) {
            if (!categories.includes('mobile'))
                categories.push('mobile');
        }
        // Machine Learning & AI - map to data category (ML blueprints stored as 'ml' in DB but query as 'data')
        if (focusLower.includes('machine learning') || focusLower.includes('ml') || focusLower.includes('artificial intelligence') || focusLower.includes('ai')) {
            if (!categories.includes('data'))
                categories.push('data');
        }
        // IoT - map to backend (IoT often involves backend services)
        if (focusLower.includes('iot') || focusLower.includes('internet of things') || focusLower.includes('embedded')) {
            if (!categories.includes('backend'))
                categories.push('backend');
        }
        // Blockchain/Web3 - map to backend
        if (focusLower.includes('blockchain') || focusLower.includes('web3') || focusLower.includes('crypto') || focusLower.includes('smart contract')) {
            if (!categories.includes('backend'))
                categories.push('backend');
        }
        // Security - map to backend (security often involves backend/auth)
        if (focusLower.includes('security') || focusLower.includes('cybersecurity') || focusLower.includes('cyber security')) {
            if (!categories.includes('backend'))
                categories.push('backend');
        }
        // Software Architecture & System Design - map to backend
        if (focusLower.includes('architecture') || focusLower.includes('system design') || focusLower.includes('software architecture')) {
            if (!categories.includes('backend'))
                categories.push('backend');
        }
    }
    return categories;
}
// Supabase configuration
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/**
 * Get Supabase client for server-side operations
 * Uses pooled service role client for admin operations
 */
function getSupabaseAdmin() {
    try {
        return (0, pooledServiceClient_1.getPooledServiceClient)();
    }
    catch (error) {
        console.error('[BlueprintClient] Failed to get service client:', error);
        return null;
    }
}
/**
 * Get Supabase client for read operations
 * Uses pooled anon client for public reads
 */
function getSupabaseClient() {
    try {
        return (0, pooledAnonClient_1.getPooledAnonClient)();
    }
    catch (error) {
        console.error('[BlueprintClient] Failed to get anon client:', error);
        return null;
    }
}
// ============================================
// READ OPERATIONS
// ============================================
/**
 * Get all active blueprints
 */
async function getAllBlueprints() {
    const supabase = getSupabaseClient();
    if (!supabase)
        return [];
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false });
        if (error)
            throw error;
        return (data || []).map((row) => (0, blueprint_1.blueprintFromRow)(row));
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprints:', error);
        return [];
    }
}
/**
 * Get blueprint by ID
 */
async function getBlueprintById(id) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return null;
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('*')
            .eq('id', id)
            .single();
        if (error)
            throw error;
        return data ? (0, blueprint_1.blueprintFromRow)(data) : null;
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprint by id:', error);
        return null;
    }
}
/**
 * Get blueprint by slug
 */
async function getBlueprintBySlug(slug) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return null;
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('*')
            .eq('slug', slug)
            .eq('is_active', true)
            .single();
        if (error)
            throw error;
        return data ? (0, blueprint_1.blueprintFromRow)(data) : null;
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprint by slug:', error);
        return null;
    }
}
/**
 * Get blueprints by category
 */
async function getBlueprintsByCategory(category) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return [];
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('*')
            .eq('category', category)
            .eq('is_active', true)
            .order('difficulty');
        if (error)
            throw error;
        return (data || []).map((row) => (0, blueprint_1.blueprintFromRow)(row));
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprints by category:', error);
        return [];
    }
}
/**
 * Get blueprints by difficulty
 */
async function getBlueprintsByDifficulty(difficulty) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return [];
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('*')
            .eq('difficulty', difficulty)
            .eq('is_active', true)
            .order('category');
        if (error)
            throw error;
        return (data || []).map((row) => (0, blueprint_1.blueprintFromRow)(row));
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprints by difficulty:', error);
        return [];
    }
}
/**
 * Get a random blueprint with optional filters
 */
async function getRandomBlueprint(filters) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return null;
    try {
        let query = supabase
            .from('blueprints')
            .select('*')
            .eq('is_active', true);
        if (filters?.category) {
            query = query.eq('category', filters.category);
        }
        if (filters?.difficulty) {
            query = query.eq('difficulty', filters.difficulty);
        }
        if (filters?.language) {
            query = query.eq('language', filters.language);
        }
        if (filters?.excludeIds && filters.excludeIds.length > 0) {
            // Filter out excluded IDs - Supabase .not() with 'in' operator
            query = query.not('id', 'in', `(${filters.excludeIds.join(',')})`);
        }
        const { data, error } = await query;
        if (error)
            throw error;
        if (!data || data.length === 0)
            return null;
        // Random selection
        const randomIndex = Math.floor(Math.random() * data.length);
        return (0, blueprint_1.blueprintFromRow)(data[randomIndex]);
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching random blueprint:', error);
        return null;
    }
}
/**
 * Get multiple random blueprints with survey-based personalization
 * Uses weighted random selection: higher-scoring blueprints are more likely to be chosen
 */
async function getMultipleRandomBlueprints(options) {
    const supabase = getSupabaseClient();
    if (!supabase)
        return [];
    try {
        let query = supabase
            .from('blueprints')
            .select('*')
            .eq('is_active', true);
        // PRIORITY 1: If survey data has mission focus, use those categories
        if (options.surveyData?.missionFocus && options.surveyData.missionFocus.length > 0) {
            const missionFocusCategories = mapMissionFocusToCategories(options.surveyData.missionFocus);
            if (missionFocusCategories.length > 0) {
                query = query.in('category', missionFocusCategories);
            }
        }
        // PRIORITY 2: If category is explicitly provided, use it
        else if (options.category) {
            query = query.eq('category', options.category);
        }
        // PRIORITY 3: Otherwise, filter based on industry
        else if (options.industry) {
            const categories = mapIndustryToCategories(options.industry);
            if (categories.length > 0) {
                query = query.in('category', categories);
            }
        }
        // If survey data has difficulty, filter by it (strict mode)
        // But also include adjacent difficulties for variety
        if (options.difficulty) {
            const difficultyOrder = ['beginner', 'intermediate', 'advanced'];
            const idx = difficultyOrder.indexOf(options.difficulty);
            // Include current difficulty and adjacent ones
            const allowedDifficulties = [options.difficulty];
            if (idx > 0)
                allowedDifficulties.push(difficultyOrder[idx - 1]);
            if (idx < difficultyOrder.length - 1)
                allowedDifficulties.push(difficultyOrder[idx + 1]);
            query = query.in('difficulty', allowedDifficulties);
        }
        if (options.language) {
            query = query.eq('language', options.language);
        }
        if (options.excludeIds && options.excludeIds.length > 0) {
            // Filter out excluded IDs
            query = query.not('id', 'in', `(${options.excludeIds.join(',')})`);
        }
        const { data, error } = await query;
        if (error) {
            console.error('[BlueprintClient] Query error:', error);
            throw error;
        }
        if (!data || data.length === 0) {
            return [];
        }
        const blueprints = data.map((row) => (0, blueprint_1.blueprintFromRow)(row));
        // If no survey data, fall back to random selection
        if (!options.surveyData) {
            const shuffled = [...blueprints].sort(() => Math.random() - 0.5);
            return shuffled.slice(0, Math.min(options.count, shuffled.length));
        }
        // ROUND-ROBIN CATEGORY SELECTION
        // When user has multiple mission focus areas, ensure fair distribution
        const userCategories = mapMissionFocusToCategories(options.surveyData.missionFocus);
        // Count blueprints per category
        const categoryCount = {};
        blueprints.forEach(b => {
            categoryCount[b.category] = (categoryCount[b.category] || 0) + 1;
        });
        if (userCategories.length > 1) {
            // Round-robin: pick from each category in rotation
            // If one category is exhausted, fall back to other available categories
            const selected = [];
            const usedBlueprintIds = new Set();
            for (let i = 0; i < options.count; i++) {
                // Find categories that still have available blueprints
                const availableCategories = userCategories.filter(cat => {
                    const available = blueprints.filter(b => b.category === cat && !usedBlueprintIds.has(b.id));
                    return available.length > 0;
                });
                if (availableCategories.length === 0) {
                    break;
                }
                // Randomly pick from available categories (instead of strict round-robin)
                // This gives variety while still respecting user's category preferences
                const randomCategoryIndex = Math.floor(Math.random() * availableCategories.length);
                const targetCategory = availableCategories[randomCategoryIndex];
                // Get blueprints from this category
                const categoryBlueprints = blueprints.filter(b => b.category === targetCategory && !usedBlueprintIds.has(b.id));
                if (categoryBlueprints.length === 0) {
                    continue;
                }
                // Score blueprints within this category
                const scored = categoryBlueprints.map(blueprint => ({
                    blueprint,
                    score: scoreBlueprintForUser(blueprint, options.surveyData),
                }));
                // Sort by score and pick the best one (with some randomness for variety)
                scored.sort((a, b) => b.score - a.score);
                // Pick from top 3 candidates randomly for variety
                const topCandidates = scored.slice(0, Math.min(3, scored.length));
                const randomIdx = Math.floor(Math.random() * topCandidates.length);
                const chosen = topCandidates[randomIdx].blueprint;
                selected.push(chosen);
                usedBlueprintIds.add(chosen.id);
            }
            return selected;
        }
        // Single category or no categories - use scoring-based selection
        // Score each blueprint based on survey data
        const scoredBlueprints = blueprints.map(blueprint => ({
            blueprint,
            score: scoreBlueprintForUser(blueprint, options.surveyData),
        }));
        // Sort by score (highest first)
        scoredBlueprints.sort((a, b) => b.score - a.score);
        // Weighted random selection: higher scores get picked more often
        const selected = [];
        const available = [...scoredBlueprints];
        while (selected.length < options.count && available.length > 0) {
            // Calculate weights (score + base weight to ensure even low-scorers have a chance)
            const totalWeight = available.reduce((sum, item) => sum + item.score + 5, 0);
            let random = Math.random() * totalWeight;
            for (let i = 0; i < available.length; i++) {
                random -= (available[i].score + 5);
                if (random <= 0) {
                    selected.push(available[i].blueprint);
                    available.splice(i, 1);
                    break;
                }
            }
            // Safety: if loop completes without selection, take the first
            if (random > 0 && available.length > 0) {
                selected.push(available[0].blueprint);
                available.shift();
            }
        }
        return selected;
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching multiple random blueprints:', error);
        return [];
    }
}
/**
 * Map user's industry from survey to appropriate blueprint categories
 * Technical industries get code-based missions, others get non-technical
 */
function mapIndustryToCategories(industry) {
    // Technical industries - get code-based blueprints
    const technicalIndustries = [
        'Technology & Software',
        'Technology', // Handle both "Technology" and "Technology & Software"
        'Engineering',
        'Data Science & Analytics',
    ];
    // Check if industry contains "Technology" or matches technical industries
    if (technicalIndustries.includes(industry) || industry.toLowerCase().includes('technology')) {
        return ['backend', 'frontend', 'devops', 'mobile', 'data'];
    }
    // Non-technical industries - map to specific non-technical categories
    const industryMapping = {
        'Healthcare & Medical': ['healthcare'],
        'Finance & Banking': ['finance'],
        'Marketing & Communications': ['marketing'],
        // Add more mappings as needed
    };
    const mapped = industryMapping[industry];
    if (mapped) {
        return mapped;
    }
    // Default: return all non-technical categories for unknown industries
    return ['healthcare', 'finance', 'marketing', 'general_professional'];
}
// ============================================
// WRITE OPERATIONS (Admin only)
// ============================================
/**
 * Map blueprint category to database-compatible category
 * The database only allows: backend, frontend, devops, mobile, data
 * But blueprints.json may have: ml, iot, blockchain, security, architecture
 */
function mapCategoryToDatabase(category) {
    const categoryMap = {
        'ml': 'data', // Machine Learning → data
        'iot': 'backend', // IoT → backend
        'blockchain': 'backend', // Blockchain → backend
        'security': 'backend', // Security → backend
        'architecture': 'backend', // Architecture → backend
    };
    // If category is already valid, return as-is
    const validCategories = ['backend', 'frontend', 'devops', 'mobile', 'data', 'healthcare', 'finance', 'marketing', 'general_professional'];
    if (validCategories.includes(category)) {
        return category;
    }
    // Otherwise, map it
    return categoryMap[category.toLowerCase()] || 'backend'; // Default to backend if unknown
}
/**
 * Convert Blueprint to database row format for inserts
 * Excludes 'id' to let the database auto-generate UUID
 */
function blueprintToRowForInsert(blueprint) {
    return {
        name: blueprint.name,
        slug: blueprint.slug,
        description: blueprint.description,
        category: mapCategoryToDatabase(blueprint.category),
        subcategory: blueprint.subcategory ?? null,
        language: blueprint.language,
        framework: blueprint.framework ?? null,
        difficulty: blueprint.difficulty,
        mission_type: blueprint.missionType ?? 'technical',
        code: blueprint.code,
        code_filename: blueprint.codeFilename,
        test_code: blueprint.testCode,
        test_filename: blueprint.testFilename,
        test_framework: blueprint.testFramework,
        expected_test_count: blueprint.expectedTestCount,
        test_dependencies: blueprint.testDependencies ?? null,
        task_description: blueprint.taskDescription ?? null,
        test_descriptions: blueprint.testDescriptions ?? null,
        concept_name: blueprint.conceptName ?? null,
        concept_description: blueprint.conceptDescription ?? null,
        target_error: blueprint.targetError ?? null,
        error_pattern: blueprint.errorPattern ?? null,
        error_description: blueprint.errorDescription ?? null,
        breaking_strategy: blueprint.breakingStrategy ?? null,
        target_functions: blueprint.targetFunctions,
        story_template: blueprint.storyTemplate,
        non_technical_content: blueprint.nonTechnicalContent ?? null,
        skills: blueprint.skills,
        industries: blueprint.industries,
        author: blueprint.author ?? null,
        version: blueprint.version,
        is_active: blueprint.isActive,
    };
}
/**
 * Insert a new blueprint
 */
async function insertBlueprint(blueprint) {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
        return { success: false, error: 'Supabase not configured' };
    }
    try {
        const row = blueprintToRowForInsert(blueprint);
        const { data, error } = await supabase
            .from('blueprints')
            .insert(row)
            .select('id')
            .single();
        if (error)
            throw error;
        return { success: true, id: data?.id };
    }
    catch (error) {
        console.error('[BlueprintClient] Error inserting blueprint:', error);
        return { success: false, error: error.message || 'Unknown error' };
    }
}
/**
 * Upsert a blueprint (insert or update by slug)
 */
async function upsertBlueprint(blueprint) {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
        return { success: false, error: 'Supabase not configured' };
    }
    try {
        const row = blueprintToRowForInsert(blueprint);
        const { data, error } = await supabase
            .from('blueprints')
            .upsert(row, { onConflict: 'slug' })
            .select('id')
            .single();
        if (error)
            throw error;
        return { success: true, id: data?.id };
    }
    catch (error) {
        console.error('[BlueprintClient] Error upserting blueprint:', error);
        return { success: false, error: error.message || 'Unknown error' };
    }
}
/**
 * Update an existing blueprint
 */
async function updateBlueprint(id, updates) {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
        return { success: false, error: 'Supabase not configured' };
    }
    try {
        // Convert camelCase to snake_case for the update
        const dbUpdates = {};
        if (updates.name !== undefined)
            dbUpdates.name = updates.name;
        if (updates.slug !== undefined)
            dbUpdates.slug = updates.slug;
        if (updates.description !== undefined)
            dbUpdates.description = updates.description;
        if (updates.category !== undefined)
            dbUpdates.category = updates.category;
        if (updates.subcategory !== undefined)
            dbUpdates.subcategory = updates.subcategory;
        if (updates.language !== undefined)
            dbUpdates.language = updates.language;
        if (updates.framework !== undefined)
            dbUpdates.framework = updates.framework;
        if (updates.difficulty !== undefined)
            dbUpdates.difficulty = updates.difficulty;
        if (updates.code !== undefined)
            dbUpdates.code = updates.code;
        if (updates.codeFilename !== undefined)
            dbUpdates.code_filename = updates.codeFilename;
        if (updates.testCode !== undefined)
            dbUpdates.test_code = updates.testCode;
        if (updates.testFilename !== undefined)
            dbUpdates.test_filename = updates.testFilename;
        if (updates.testFramework !== undefined)
            dbUpdates.test_framework = updates.testFramework;
        if (updates.expectedTestCount !== undefined)
            dbUpdates.expected_test_count = updates.expectedTestCount;
        if (updates.targetFunctions !== undefined)
            dbUpdates.target_functions = updates.targetFunctions;
        if (updates.storyTemplate !== undefined)
            dbUpdates.story_template = updates.storyTemplate;
        if (updates.skills !== undefined)
            dbUpdates.skills = updates.skills;
        if (updates.industries !== undefined)
            dbUpdates.industries = updates.industries;
        if (updates.author !== undefined)
            dbUpdates.author = updates.author;
        if (updates.version !== undefined)
            dbUpdates.version = updates.version;
        if (updates.isActive !== undefined)
            dbUpdates.is_active = updates.isActive;
        const { error } = await supabase
            .from('blueprints')
            .update(dbUpdates)
            .eq('id', id);
        if (error)
            throw error;
        return { success: true };
    }
    catch (error) {
        console.error('[BlueprintClient] Error updating blueprint:', error);
        return { success: false, error: error.message || 'Unknown error' };
    }
}
/**
 * Deactivate a blueprint (soft delete)
 */
async function deactivateBlueprint(id) {
    return updateBlueprint(id, { isActive: false });
}
/**
 * Delete a blueprint permanently
 */
async function deleteBlueprint(id) {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
        return { success: false, error: 'Supabase not configured' };
    }
    try {
        const { error } = await supabase
            .from('blueprints')
            .delete()
            .eq('id', id);
        if (error)
            throw error;
        return { success: true };
    }
    catch (error) {
        console.error('[BlueprintClient] Error deleting blueprint:', error);
        return { success: false, error: error.message || 'Unknown error' };
    }
}
/**
 * Seed all blueprints from the local blueprint library
 */
async function seedAllBlueprints(blueprints) {
    const results = {
        success: true,
        seeded: 0,
        failed: 0,
        details: [],
    };
    for (const blueprint of blueprints) {
        const result = await upsertBlueprint(blueprint);
        results.details.push({
            slug: blueprint.slug,
            success: result.success,
            error: result.error,
        });
        if (result.success) {
            results.seeded++;
        }
        else {
            results.failed++;
            results.success = false;
        }
    }
    return results;
}
// ============================================
// STATISTICS
// ============================================
/**
 * Get blueprint count by category
 */
async function getBlueprintCountByCategory() {
    const supabase = getSupabaseClient();
    const counts = {
        // Technical categories
        backend: 0,
        frontend: 0,
        devops: 0,
        mobile: 0,
        data: 0,
        // Non-technical categories
        healthcare: 0,
        finance: 0,
        marketing: 0,
        general_professional: 0,
    };
    if (!supabase)
        return counts;
    try {
        const { data, error } = await supabase
            .from('blueprints')
            .select('category')
            .eq('is_active', true);
        if (error)
            throw error;
        for (const row of data || []) {
            if (row.category in counts) {
                counts[row.category]++;
            }
        }
        return counts;
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprint counts:', error);
        return counts;
    }
}
/**
 * Get total blueprint count
 */
async function getBlueprintCount() {
    const supabase = getSupabaseClient();
    if (!supabase)
        return 0;
    try {
        const { count, error } = await supabase
            .from('blueprints')
            .select('*', { count: 'exact', head: true })
            .eq('is_active', true);
        if (error)
            throw error;
        return count || 0;
    }
    catch (error) {
        console.error('[BlueprintClient] Error fetching blueprint count:', error);
        return 0;
    }
}
