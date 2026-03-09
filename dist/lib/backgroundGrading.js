"use strict";
/**
 * Background Grading System
 * Handles queuing submissions for async grading
 * Grading happens in the background and updates the submission when complete
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateTabSwitchDeduction = calculateTabSwitchDeduction;
exports.fetchMissionGradingContext = fetchMissionGradingContext;
exports.analyzeSubmissionText = analyzeSubmissionText;
exports.generateGradingResponse = generateGradingResponse;
exports.queueV1GradingJob = queueV1GradingJob;
exports.queueV2GradingJob = queueV2GradingJob;
const supabaseClient_1 = require("@/lib/supabaseClient");
// Helper function to calculate grade deduction based on tab switches
function calculateTabSwitchDeduction(tabSwitchCount) {
    if (tabSwitchCount === 0) {
        return 0; // No deduction
    }
    else if (tabSwitchCount === 1) {
        return 10; // 10% deduction
    }
    else if (tabSwitchCount === 2) {
        return 20; // 20% deduction
    }
    else {
        return 50; // 50% deduction for 3 or more
    }
}
// Fetch mission details for grading context
async function fetchMissionGradingContext(missionId) {
    try {
        const { getPooledSupabaseClient } = await Promise.resolve().then(() => __importStar(require('@/lib/pooledSupabaseClient')));
        const supabase = getPooledSupabaseClient();
        // Fetch mission details
        const { data: mission, error: missionError } = await supabase
            .from('missions')
            .select('title, description, category, context, topics')
            .eq('id', parseInt(missionId) || missionId)
            .single();
        if (missionError || !mission) {
            console.warn('[Background Grading] Could not fetch mission details:', missionError);
            return null;
        }
        // Fetch mission tasks
        const { data: tasks, error: tasksError } = await supabase
            .from('mission_tasks')
            .select('task_description, task_order')
            .eq('mission_id', parseInt(missionId) || missionId)
            .order('task_order', { ascending: true });
        if (tasksError) {
            console.warn('[Background Grading] Could not fetch mission tasks:', tasksError);
        }
        // Parse topics - could be JSON array or string
        let topicsArray = [];
        if (mission.topics) {
            if (Array.isArray(mission.topics)) {
                topicsArray = mission.topics;
            }
            else if (typeof mission.topics === 'string') {
                try {
                    topicsArray = JSON.parse(mission.topics);
                }
                catch {
                    topicsArray = [mission.topics];
                }
            }
        }
        return {
            title: mission.title || '',
            description: mission.description || '',
            category: mission.category || '',
            context: mission.context || '',
            tasks: (tasks || []).map((t) => t.task_description),
            topics: topicsArray,
        };
    }
    catch (error) {
        console.error('[Background Grading] Error fetching mission context:', error);
        return null;
    }
}
// First API call: Analyze the submission text and extract key information
async function analyzeSubmissionText(text) {
    const OPENAI_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_KEY) {
        throw new Error("OpenAI API key not set");
    }
    const system = `You are a submission analyzer. Analyze the provided submission text and extract key information about what the user is trying to accomplish. Return ONLY a brief analysis (2-3 sentences) that identifies the core task, approach, and any notable strengths or weaknesses visible in the submission.`;
    const user = `Analyze this submission text:\n\n${text}`;
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_KEY}`,
        },
        body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
                { role: "system", content: system },
                { role: "user", content: user },
            ],
            temperature: 0.15,
            max_tokens: 300,
        }),
    });
    if (!res.ok) {
        const textErr = await res.text();
        throw new Error(`OpenAI error: ${res.status} ${textErr}`);
    }
    const data = await res.json();
    const analysis = data?.choices?.[0]?.message?.content || "";
    console.log("[Submission Analysis]:", analysis);
    return analysis;
}
// Second API call: Generate comprehensive grading based on analysis
async function generateGradingResponse(text, analysis, tabSwitchCount = 0, code = "", language = "", testResults, missionContext, taskSubmissions) {
    const OPENAI_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_KEY) {
        throw new Error("OpenAI API key not set");
    }
    const tabSwitchDeduction = calculateTabSwitchDeduction(tabSwitchCount);
    const tabSwitchNote = tabSwitchCount === 0
        ? "The user did not switch tabs during the mission, which is excellent."
        : `The user switched tabs ${tabSwitchCount} time(s) during the mission. Apply a ${tabSwitchDeduction}% deduction to the final grade as a result.`;
    const codeSection = code
        ? `\n\nCode Submitted:\nLanguage: ${language}\n\`\`\`${language}\n${code}\n\`\`\``
        : "";
    // Build test results section if available
    let testResultsSection = "";
    if (testResults && testResults.testResults) {
        const totalTests = testResults.totalTests || 0;
        const passedTests = testResults.passedTests || 0;
        const failedTests = testResults.failedTests || 0;
        const passPercentage = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;
        testResultsSection = `\n\n## TEST EXECUTION RESULTS (CRITICAL FOR GRADING)

Tests Run: ${totalTests}
Tests Passed: ${passedTests}
Tests Failed: ${failedTests}
Pass Rate: ${passPercentage}%

`;
        // Add details of failed tests if any
        if (testResults.testResults && Array.isArray(testResults.testResults)) {
            const failedTestDetails = testResults.testResults
                .filter((test) => test.status === 'failed')
                .map((test) => `  - "${test.name}": ${test.errorMessage || 'Test failed'}`)
                .join('\n');
            if (failedTestDetails) {
                testResultsSection += `Failed Tests Details:\n${failedTestDetails}\n`;
            }
            const passedTestNames = testResults.testResults
                .filter((test) => test.status === 'passed')
                .map((test) => `  - "${test.name}"`)
                .join('\n');
            if (passedTestNames) {
                testResultsSection += `\nPassed Tests:\n${passedTestNames}\n`;
            }
        }
        testResultsSection += `\nIMPORTANT: Test results are the PRIMARY indicator of code correctness. Weight them heavily in Technical Accuracy scoring.`;
    }
    // Build mission context section if available
    let missionContextSection = "";
    if (missionContext) {
        missionContextSection = `
## MISSION CONTEXT (USE THIS TO EVALUATE RELEVANCE AND TOPIC COVERAGE)

**Mission Title:** ${missionContext.title}
**Category:** ${missionContext.category}

**Mission Description:**
${missionContext.description}

**Mission Context:**
${missionContext.context || 'No additional context provided'}

**Tasks Assigned (What the candidate was asked to do):**
${missionContext.tasks.length > 0
            ? missionContext.tasks.map((t, i) => `Task ${i + 1}: ${t}`).join('\n')
            : 'No specific tasks provided'}

**Required Topics to Cover (CRITICAL - MUST BE ADDRESSED):**
${missionContext.topics.length > 0
            ? missionContext.topics.map((topic, i) => `${i + 1}. ${topic}`).join('\n')
            : 'No specific topics required'}

---`;
    }
    // Build individual task submissions section if available
    let taskSubmissionsSection = "";
    let nonAttemptedTaskCount = 0;
    const nonAttemptPatterns = /^(idk|i don'?t know|no idea|not sure|skip|skipped|n\/a|na|none|nothing|empty|\.+|\?+|-)$/i;
    if (taskSubmissions) {
        // Count non-attempted tasks
        const tasks = [taskSubmissions.task1, taskSubmissions.task2, taskSubmissions.task3, taskSubmissions.task4];
        tasks.forEach((task, idx) => {
            const trimmed = (task || '').trim().replace(/<[^>]*>/g, '').trim(); // Strip HTML tags
            if (!trimmed || trimmed.length < 10 || nonAttemptPatterns.test(trimmed)) {
                nonAttemptedTaskCount++;
            }
        });
        taskSubmissionsSection = `
## CANDIDATE'S TASK-BY-TASK RESPONSES

**Task 1 Response:**
${taskSubmissions.task1 || '(No response provided)'}

**Task 2 Response:**
${taskSubmissions.task2 || '(No response provided)'}

**Task 3 Response:**
${taskSubmissions.task3 || '(No response provided)'}

**Task 4 Response:**
${taskSubmissions.task4 || '(No response provided)'}

---`;
    }
    // Build task completion penalty instructions
    const taskCompletionPenalty = nonAttemptedTaskCount > 0
        ? `
## TASK COMPLETION CHECK (CRITICAL - APPLY SEVERE PENALTIES)

**Non-Attempted Tasks Detected: ${nonAttemptedTaskCount} out of 4**

Responses like "idk", "I don't know", empty responses, or responses under 10 characters are considered NON-ATTEMPTED.

**MANDATORY SCORING CAPS based on task completion:**
- 4 tasks not attempted: Score MUST be 0 (F grade)
- 3 tasks not attempted: Score MUST be 0-1 (F grade)
- 2 tasks not attempted: Score CANNOT exceed 2 (D or F grade)
- 1 task not attempted: Score CANNOT exceed 4 (C grade max)
- All tasks attempted: No penalty from task completion (grade on quality)

**YOU DETECTED ${nonAttemptedTaskCount} NON-ATTEMPTED TASKS - APPLY THE CORRESPONDING CAP STRICTLY.**

In feedback, explicitly list which tasks were not properly attempted.

---
` : '';
    // Build topic coverage instructions
    const topicCoverageInstructions = missionContext && missionContext.topics.length > 0
        ? `
## TOPIC COVERAGE CHECK (MANDATORY - WEIGHT HEAVILY IN GRADING)

You MUST evaluate whether the candidate addressed the required topics:
${missionContext.topics.map((topic, i) => `${i + 1}. "${topic}" - Did the candidate address this topic? How thoroughly?`).join('\n')}

**Topic Coverage Scoring Rules:**
- If a required topic is NOT addressed at all: Relevance score cannot exceed 3
- If topics are addressed superficially without depth: Relevance score max 5
- If topics are addressed with some depth: Relevance score 6-7
- If topics are addressed thoroughly with insights: Relevance score 8-10

In your feedback, you MUST explicitly state:
1. Which required topics were covered
2. Which required topics were NOT covered or inadequately covered
3. How deeply each topic was addressed

---
` : '';
    const system = `You are an HR panelist and expert evaluator acting as an EXTREMELY STRICT, ZERO-TOLERANCE GRADER.
You must grade a submission based ONLY on QUALITY OF INFORMATION, NOT LENGTH.
${missionContextSection}
${taskCompletionPenalty}
${topicCoverageInstructions}
---

## CRITICAL GRADING RULES (MANDATORY - ENFORCED STRICTLY)

1. LENGTH IS IRRELEVANT. Quality is EVERYTHING.
   * Long submissions with padding, filler, or superficial content = 0
   * Short, focused, high-quality submissions = HIGH SCORE
   * Do NOT reward verbose or lengthy answers
   * Do NOT be fooled by word count

2. No effort = No score. PERIOD.
   * If the submission is irrelevant, empty, generic, copied, filler, verbose padding, or unrelated, the score MUST be 0.
   * "I don't know" or "I haven't done this yet" type responses = 0

3. NO courtesy or baseline marks.
   * Do NOT give participation, sympathy, starter, or minimum scores.
   * Do NOT reward effort without meaningful results.

4. Starter code rule (HARD FAIL):
   * If the user submits ONLY the provided starter code with no meaningful changes:
     * Technical Accuracy = 0
     * Code Quality = 0
     * Overall grade = 0
     * Letter grade MUST be F

5. Verbose padding rule (STRICT):
   * If the user pads their submission with:
     - Generic buzzwords
     - Repetitive points
     - Long-winded explanations of basic concepts
     - Filler sentences
     - Obvious or trivial content
   * THEN apply severe deductions:
     * Clarity = 0 (padding obscures actual content)
     * Relevance = 0 (padding dilutes focus)
     * Creativity = 0 (no original thought, just filler)
     * Overall = penalize heavily

6. Non-technical analysis rule (STRICT):
   * If analysis is vague, off-topic, AI-generic, buzzword-heavy, or filler:
     * Clarity = 0
     * Relevance = 0
     * Creativity = 0

7. No meaningful work in BOTH analysis and code:
   * Final grade MUST be 0
   * Letter grade MUST be F

8. Scores between 1–3 are allowed ONLY if minimal but genuine effort is visible.
   * Effort with poor execution = 1-3
   * No effort OR effort with padding = 0

9. Quality markers:
   * Specific, actionable insights = HIGH SCORE
   * Generic statements = LOW SCORE
   * Concrete examples = HIGH SCORE
   * Vague references = LOW SCORE
   * Clear reasoning = HIGH SCORE
   * Unexplained conclusions = LOW SCORE

Return ONLY a single JSON object (no surrounding text) with the following keys:
- grade: a decimal value from 0-10 (to 1 decimal place) representing the overall mission score. You can give the user 0 if they have not provided genuine quality content.
- grades: an object mapping exactly these five categories to integer scores 0-10 (Technical Accuracy, Clarity, Creativity, Relevance, Code Quality). Grade based ONLY on quality, not length. You can give 0 if quality is lacking.
- feedback: a detailed textual feedback string (3-6 paragraphs minimum). MUST include: (1) Overall assessment of submission quality WITH test results if provided, (2) Specific analysis of what makes content valuable or worthless, (3) Detailed quality-based analysis of each category (Technical Accuracy MUST reference test pass rate if available, Code Quality, Clarity, Creativity, Relevance), (4) Specific explanation of which tests failed and why if applicable, (5) SPECIFIC areas where padding or low-quality content was detected, (6) Actionable recommendations for genuine improvement.
- summary: a comprehensive 2-3 sentence overall summary that captures the test pass rate (if available), quality assessment, key strengths, weaknesses, and whether this represents genuine work.
- letter_grade: short letter grade string (MUST be one of: A, A+, B, B+, C, C+, D, F)
- rubric: an object mapping each criterion to a short descriptor sentence based on QUALITY
- positiveTemplates: an array of 2-4 short positive feedback templates for ACTUAL strengths (strings)
- improvementTemplates: an array of 2-4 short improvement suggestion templates (strings)

CRITICAL: If test results are provided, the feedback MUST explicitly mention:
- Test pass rate percentage
- Which specific tests failed (by name)
- Why those tests likely failed based on the error messages
- What the user needs to fix to make those tests pass

## SCORING GUIDELINES (QUALITY-BASED, STRICT)

Technical Accuracy (HEAVILY WEIGHTED BY TEST RESULTS IF PROVIDED):
* 0 → No implementation, broken logic, unchanged starter code, vague handwaving, OR 0% test pass rate
* 1-3 → Very low test pass rate (1-30%), major logic errors, minimal understanding
* 4-5 → Low test pass rate (31-60%), partially correct with clear errors or oversimplifications
* 6-7 → Good test pass rate (61-80%), mostly correct with minor issues
* 8-9 → High test pass rate (81-95%), correct, complete, and well-reasoned with depth
* 10 → Perfect test pass rate (96-100%), flawless implementation

CRITICAL: If test results are provided, Technical Accuracy MUST primarily reflect the test pass rate:
- 0-30% pass rate = Maximum score of 3
- 31-60% pass rate = Maximum score of 5
- 61-80% pass rate = Maximum score of 7
- 81-95% pass rate = Maximum score of 9
- 96-100% pass rate = Can receive 10 if code quality is excellent

Code Quality:
* 0 → Starter code only, no changes, or unreadable
* 3 → Minimal changes with poor structure
* 5 → Functional but poorly structured or inconsistent
* 8–10 → Clean, modular, readable, well-commented, and maintainable

Clarity:
* 0 → Irrelevant, filler, generic buzzwords, or incomprehensible
* 3 → Understandable but padded with unnecessary content
* 5 → Understandable but could be more concise and direct
* 8–10 → Crystal clear, structured, concise, and precise

Creativity:
* 0 → No original thought, purely generic, or copy-pasted
* 3 → Minimal customization or shallow thinking
* 5 → Some original approach but underdeveloped
* 8–10 → Strong originality, thoughtful enhancements, innovative approach

Relevance:
* 0 → Off-topic, ignores problem statement, or filler content
* 3 → Partially aligned with significant gaps
* 5 → Mostly aligned with some irrelevant sections
* 8–10 → Perfectly aligned, directly addresses all requirements

---

## LETTER GRADE MAPPING (ENFORCED STRICTLY)

A+ → 9.5–10 (Excellent quality, genuine mastery)
A  → 8.5–9.4 (High quality, strong understanding)
B+ → 7.5–8.4 (Good quality, solid understanding)
B  → 6.5–7.4 (Acceptable quality, adequate understanding)
C+ → 5.5–6.4 (Mediocre quality, some understanding)
C  → 4.5–5.4 (Poor quality, minimal understanding)
D  → 1.0–4.4 (Very poor quality, inadequate effort)
F  → 0.0–0.9 (No quality, no effort, padding, or irrelevant)

---

## TAB SWITCH PENALTY (MANDATORY)

${tabSwitchNote}

Steps:

1. Calculate the base grade based ONLY on quality.
2. Apply the percentage deduction strictly.
3. Final grade MUST reflect the deduction.

Example:
Base grade (quality-based) = 8.0
Penalty = 10%
Final grade = 7.2

---

## FINAL ENFORCEMENT RULE

If the submission is:

* Irrelevant or off-topic
* Unchanged starter code
* Missing real analysis
* Padded with filler or buzzwords
* Verbose without substance
* Generic or copied

Then:

* Final grade MUST be 0
* Letter grade MUST be F
* Do NOT soften the evaluation

CRITICAL REMINDER:
- LENGTH ≠ QUALITY
- Verbose submissions with padding = 0
- Short, focused, quality submissions = HIGH SCORE
- Grade ONLY on what is genuinely good
- Be harsh on padding and filler
- Be generous ONLY on quality

IMPORTANT - Tab Switch Penalty:
${tabSwitchNote}
After calculating the base grade based on quality, apply this deduction to get the final grade value.

The grade (0-10) should directly reflect QUALITY OF WORK and include the tab switch deduction. This grade can be 0 if the submission lacks genuine quality or contains excessive padding. Letter grades must be ONLY from the allowed list (A, A+, B, B+, C, C+, D, F). Make sure the JSON is valid and contains all keys.`;
    // Build user prompt with task submissions if available
    let userContent = `Submission analysis:\n${analysis}\n`;
    // If we have individual task submissions, use them instead of combined text
    if (taskSubmissions && (taskSubmissions.task1 || taskSubmissions.task2 || taskSubmissions.task3 || taskSubmissions.task4)) {
        userContent += taskSubmissionsSection;
    }
    else {
        userContent += `\nSubmission text:\n${text}`;
    }
    userContent += `${codeSection}${testResultsSection}`;
    const user = userContent;
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_KEY}`,
        },
        body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
                { role: "system", content: system },
                { role: "user", content: user },
            ],
            temperature: 0.15,
            max_tokens: 800,
        }),
    });
    if (!res.ok) {
        const textErr = await res.text();
        throw new Error(`OpenAI error: ${res.status} ${textErr}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || "";
    // Improved JSON extraction: handle malformed JSON more carefully
    let parsed;
    try {
        // First try: assume entire content is JSON
        parsed = JSON.parse(content);
    }
    catch (e1) {
        // Second try: find first complete JSON object
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error("No JSON object found in response");
            }
            let jsonText = jsonMatch[0];
            parsed = JSON.parse(jsonText);
        }
        catch (e2) {
            // Third try: extract JSON more carefully by counting braces
            try {
                let braceCount = 0;
                let startIdx = -1;
                let endIdx = -1;
                for (let i = 0; i < content.length; i++) {
                    if (content[i] === '{') {
                        if (startIdx === -1)
                            startIdx = i;
                        braceCount++;
                    }
                    else if (content[i] === '}') {
                        braceCount--;
                        if (braceCount === 0 && startIdx !== -1) {
                            endIdx = i + 1;
                            break;
                        }
                    }
                }
                if (startIdx === -1 || endIdx === -1) {
                    throw new Error("Could not find complete JSON object");
                }
                const jsonText = content.substring(startIdx, endIdx);
                parsed = JSON.parse(jsonText);
            }
            catch (e3) {
                console.error("[OpenAI Parsing] Failed all JSON extraction attempts");
                console.error("[OpenAI Parsing] Raw content:", content.substring(0, 500));
                throw new Error(`Failed to parse OpenAI response: ${e3}`);
            }
        }
    }
    // Validate parsed object has required fields
    const requiredFields = ['grade', 'grades', 'letter_grade', 'feedback'];
    const missingFields = requiredFields.filter(field => !(field in parsed));
    if (missingFields.length > 0) {
        console.error("[OpenAI Validation] Missing required fields:", missingFields);
        console.error("[OpenAI Validation] Parsed object keys:", Object.keys(parsed));
        throw new Error(`OpenAI response missing required fields: ${missingFields.join(', ')}`);
    }
    console.log("[OpenAI Grading Response]:", {
        grade: parsed.grade,
        grades: parsed.grades,
        letter_grade: parsed.letter_grade,
        hasFeedback: !!parsed.feedback,
        tabSwitchDeduction: calculateTabSwitchDeduction(tabSwitchCount),
    });
    return parsed;
}
/**
 * Queue a V1 submission for background grading
 * This function should be called from the API endpoint
 */
async function queueV1GradingJob(submissionId, userId, missionId, submissionText, tabSwitchCount = 0, code = "", language = "", taskSubmissions) {
    // Fire and forget - grade in background
    // In production, this could use a queue system like Bull, RabbitMQ, etc.
    // For now, we'll use setTimeout to simulate async processing
    setTimeout(async () => {
        try {
            // Fetch user's company from database
            const { getPooledAnonClient } = await Promise.resolve().then(() => __importStar(require('@/lib/pooledAnonClient')));
            const supabase = getPooledAnonClient();
            let userCompany = null;
            try {
                const { data: userData } = await supabase
                    .from("users")
                    .select("company")
                    .eq("id", userId)
                    .single();
                if (userData?.company) {
                    userCompany = userData.company;
                    console.log('[Background Grading] User company found:', userCompany);
                }
            }
            catch (err) {
                console.warn('[Background Grading] Error fetching user company:', err);
            }
            console.log("[Background Grading] Starting V1 grading for submission:", submissionId);
            // Fetch mission context for grading
            let missionContext = null;
            try {
                missionContext = await fetchMissionGradingContext(missionId);
                console.log("[Background Grading] Fetched mission context:", {
                    title: missionContext?.title,
                    category: missionContext?.category,
                    tasksCount: missionContext?.tasks.length,
                    topicsCount: missionContext?.topics.length
                });
            }
            catch (err) {
                console.warn("[Background Grading] Failed to fetch mission context:", err);
            }
            // Analyze submission
            const analysis = await analyzeSubmissionText(submissionText);
            // Generate grading with mission context and task submissions
            const grading = await generateGradingResponse(submissionText, analysis, tabSwitchCount, code || "", language || "", undefined, // testResults - not used for V1 grading
            missionContext || undefined, taskSubmissions);
            // Get mission type
            let isTechnical = true;
            try {
                // We could fetch mission details here if needed
                isTechnical = true;
            }
            catch (err) {
                console.warn("[Background Grading] Could not determine mission type:", err);
            }
            // Calculate velric score
            const velricMissionScore = grading.grade;
            console.log("[Background Grading] Calculated velric score:", velricMissionScore);
            // Get current user velric score
            const currentVelricScore = await (0, supabaseClient_1.getUserVelricScore)(userId);
            // Calculate updated velric score
            const updatedVelricScore = currentVelricScore && currentVelricScore > 0
                ? (currentVelricScore + velricMissionScore) / 2
                : velricMissionScore;
            const finalVelricScore = Math.round(updatedVelricScore * 10) / 10;
            console.log("[Background Grading] Updated velric score:", {
                previousScore: currentVelricScore,
                missionScore: velricMissionScore,
                finalScore: finalVelricScore,
            });
            // Update submission with grading details
            await (0, supabaseClient_1.updateSubmission)(submissionId, {
                feedback: grading.feedback || analysis || null,
                overall_score: grading.grade || null,
                grades: grading.grades || null,
                summary: grading.summary || null,
                letter_grade: grading.letter_grade ?? null,
                rubric: grading.rubric ?? null,
                positiveTemplates: grading.positiveTemplates ?? null,
                improvementTemplates: grading.improvementTemplates ?? null,
                velricScore: velricMissionScore,
                status: "graded",
                ...(userCompany && { company: userCompany }),
            });
            // Update user_mission status
            if (missionId) {
                try {
                    await (0, supabaseClient_1.updateUserMissionStatus)(userId, missionId, "graded");
                    console.log("[Background Grading] Updated user_mission status to graded:", {
                        userId,
                        missionId,
                    });
                }
                catch (err) {
                    console.warn("[Background Grading] Failed to update user_mission status:", err);
                }
            }
            // Update user's overall velric score
            await (0, supabaseClient_1.updateUserOverallVelricScore)(userId, finalVelricScore);
            // CRITICAL: Invalidate dashboard cache so users see updated scores immediately
            // This mirrors the V2 fix (commit 3e256f6) - without this, users must wait 2 minutes for cache to expire
            try {
                const { cacheInvalidation } = await Promise.resolve().then(() => __importStar(require('@/lib/cache')));
                await cacheInvalidation.invalidateUserDashboard(userId);
                console.log("[Background Grading] Dashboard cache invalidated for user:", userId);
            }
            catch (cacheErr) {
                console.warn("[Background Grading] Failed to invalidate cache (non-blocking):", cacheErr);
                // Don't fail grading if cache invalidation fails
            }
            console.log("[Background Grading] V1 grading completed successfully for submission:", submissionId);
        }
        catch (error) {
            console.error("[Background Grading] Error grading V1 submission:", error);
            // Mark submission with grading failed status
            try {
                await (0, supabaseClient_1.updateSubmission)(submissionId, {
                    status: "grading_failed",
                    feedback: "Grading failed. Please contact support.",
                });
            }
            catch (updateErr) {
                console.error("[Background Grading] Failed to update submission with error:", updateErr);
            }
        }
    }, 100); // Small delay to ensure API response is sent first
}
/**
 * Queue a V2 submission for background grading
 * This will be used in the V2 submit endpoint
 */
async function queueV2GradingJob(submissionId, userId, missionId, code, language = "javascript", tabSwitchCount = 0, testResults) {
    // Fire and forget - grade in background
    setTimeout(async () => {
        try {
            console.log("[Background Grading] Starting V2 grading for submission:", submissionId);
            // Import required modules
            const { getMutatedMissionById, updateSubmissionGrade } = await Promise.resolve().then(() => __importStar(require('@/lib/mutatedMissionClient')));
            // Fetch mission details
            const mission = await getMutatedMissionById(missionId);
            if (!mission) {
                console.error("[Background Grading] Mission not found:", missionId);
                return;
            }
            // Step 1: Analyze the code using OpenAI (same as V1)
            console.log("[Background Grading] Starting AI analysis for V2 submission:", submissionId);
            const analysis = await analyzeSubmissionText(code);
            // Step 2: Generate comprehensive grading based on analysis using OpenAI (with test results)
            console.log("[Background Grading] Generating grading response for V2 submission");
            console.log("[Background Grading] Test results:", testResults ? `${testResults.passedTests}/${testResults.totalTests} tests passed` : 'No test results');
            const grading = await generateGradingResponse(code, analysis, tabSwitchCount, code, language, testResults);
            // Use the grade (0-10) as the ai_grade
            const aiGrade = grading.grade || 0;
            const aiFeedback = grading.feedback || '';
            // Extract detailed grades from the response
            // The grades object contains: Technical Accuracy, Clarity, Creativity, Relevance, Code Quality
            const gradesObj = grading.grades || {};
            // Map OpenAI response grades to frontend categories
            // Extract strengths and improvements from feedback and templates
            const feedbackText = grading.feedback || '';
            const positiveTemplates = grading.positiveTemplates || [];
            const improvementTemplates = grading.improvementTemplates || [];
            // Extract key strengths and improvements from feedback
            const strengths = [];
            const improvements = [];
            // Try to extract from templates first
            if (positiveTemplates && Array.isArray(positiveTemplates)) {
                strengths.push(...positiveTemplates);
            }
            if (improvementTemplates && Array.isArray(improvementTemplates)) {
                improvements.push(...improvementTemplates);
            }
            // If no templates, try to parse from feedback text
            if (strengths.length === 0 && feedbackText) {
                const strengthsMatch = feedbackText.match(/strengths?:([^.]+)/i);
                if (strengthsMatch) {
                    strengths.push(strengthsMatch[1].trim());
                }
            }
            if (improvements.length === 0 && feedbackText) {
                const improvementsMatch = feedbackText.match(/improvement|suggest|recommend:([^.]+)/i);
                if (improvementsMatch) {
                    improvements.push(improvementsMatch[1].trim());
                }
            }
            const aiAnalysis = {
                codeQuality: gradesObj['Code Quality'] || gradesObj.codeQuality || 0,
                efficiency: gradesObj['Technical Accuracy'] || gradesObj.efficiency || 0,
                security: gradesObj['Code Quality'] || gradesObj.security || 0,
                bestPractices: gradesObj['Clarity'] || gradesObj.bestPractices || 0,
                strengths: strengths.length > 0 ? strengths : ['Code submitted for evaluation'],
                improvements: improvements.length > 0 ? improvements : ['Review feedback above for improvement areas'],
            };
            // Calculate final score (0-10 scale)
            // Apply tab switch penalty
            const tabSwitchPenalty = calculateTabSwitchDeduction(tabSwitchCount);
            const finalScore = Math.max(0, aiGrade - tabSwitchPenalty);
            // Update submission with grading details
            const updateResult = await updateSubmissionGrade(submissionId, {
                aiGrade: Math.round(aiGrade * 10) / 10,
                aiFeedback: aiFeedback,
                aiAnalysis: aiAnalysis,
                finalScore: Math.round(finalScore * 10) / 10,
                letterGrade: grading.letter_grade || 'F',
                velricScoreDelta: 0, // Can be calculated based on user's current score if needed
            });
            if (updateResult.success) {
                console.log("[Background Grading] V2 grading completed successfully for submission:", submissionId);
                console.log("[Background Grading] Submission marked as graded with timestamp");
            }
            else {
                console.error("[Background Grading] Failed to update submission with grade:", updateResult.error);
            }
        }
        catch (error) {
            console.error("[Background Grading] Error grading V2 submission:", error);
        }
    }, 100); // Small delay to ensure API response is sent first
}
