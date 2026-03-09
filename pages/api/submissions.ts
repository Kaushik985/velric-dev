import type { NextApiRequest, NextApiResponse } from "next";
import {
  createSubmission,
  updateSubmission,
  getUserVelricScore,
  updateUserOverallVelricScore,
  USE_DUMMY,
  updateUserMissionStatus,
} from "@/lib/supabaseClient";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";
import { queueV1GradingJob } from "@/lib/backgroundGrading";
import { determineUserType } from "@/lib/missionHelpers";

const OPENAI_KEY = process.env.OPENAI_API_KEY;

type Data = { success: boolean; id?: string; error?: string; redirectUrl?: string; isLast?: boolean };

// First API call: Analyze the submission text and extract key information
async function analyzeSubmissionText(text: string): Promise<string> {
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
      model: "gpt-3.5-turbo",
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

// Helper function to calculate grade deduction based on tab switches
function calculateTabSwitchDeduction(tabSwitchCount: number): number {
  if (tabSwitchCount === 0) {
    return 0; // No deduction
  } else if (tabSwitchCount === 1) {
    return 10; // 10% deduction
  } else if (tabSwitchCount === 2) {
    return 20; // 20% deduction
  } else {
    return 50; // 50% deduction for 3 or more
  }
}

// Second API call: Generate comprehensive grading based on analysis
async function generateGradingResponse(
  text: string,
  analysis: string,
  tabSwitchCount: number = 0,
  code: string = "",
  language: string = ""
): Promise<any> {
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

  const system = `You are an HR panelist and expert evaluator acting as a STRICT, ZERO-TOLERANCE GRADER.
You must grade a submission based ONLY on the provided analysis and submission text.

---

## CRITICAL GRADING RULES (MANDATORY)

1. No effort = No score.

   * If the submission is irrelevant, empty, generic, copied, filler, or unrelated, the score MUST be 0.

2. NO courtesy or baseline marks.

   * Do NOT give participation, sympathy, starter, or minimum scores.

3. Starter code rule (HARD FAIL):

   * If the user submits ONLY the provided starter code with no meaningful changes:

     * Technical Accuracy = 0
     * Code Quality = 0
     * Overall grade = 0
     * Letter grade MUST be F

4. Non-technical analysis rule:

   * If analysis is vague, off-topic, AI-generic, buzzword-heavy, or filler:

     * Clarity = 0
     * Relevance = 0
     * Creativity = 0

5. No meaningful work in BOTH analysis and code:

   * Final grade MUST be 0
   * Letter grade MUST be F

6. Scores between 1–3 are allowed ONLY if minimal but genuine effort is visible.
 
Return ONLY a single JSON object (no surrounding text) with the following keys:
- grade: a decimal value from 0-10 (to 1 decimal place) representing the overall mission score.you can give the user 0 also if the user has not done anything in that category
- grades: an object mapping exactly these five categories to integer scores 0-10 (Technical Accuracy, Clarity, Creativity, Relevance, Code Quality).You're free to analyze,if the user has excelled or failed in any category. you can give the user 0 also if the user has not done anything in that category.
- feedback: a detailed textual feedback string (3-6 paragraphs minimum). MUST include: (1) Overall assessment of the submission, (2) Specific strengths with examples from the submission, (3) Detailed analysis of each category (Technical Accuracy, Code Quality, Clarity, Creativity, Relevance), (4) Specific areas for improvement with actionable recommendations, (5) Reference specific parts of the code/analysis when applicable.
- summary: a comprehensive 2-3 sentence overall summary that captures the key strengths, weaknesses, and the overall quality level of the submission
- letter_grade: short letter grade string (MUST be one of: A, A+, B, B+, C, C+, D, F)
- rubric: an object mapping each criterion to a short descriptor sentence
- positiveTemplates: an array of 2-4 short positive feedback templates (strings)
- improvementTemplates: an array of 2-4 short improvement suggestion templates (strings)

## SCORING GUIDELINES (STRICT)

Technical Accuracy:

* 0 → No implementation, broken logic, or unchanged starter code
* 5 → Partially correct with clear errors
* 8–10 → Correct, complete, and well-reasoned

Code Quality:

* 0 → Starter code only or no meaningful changes
* 5 → Functional but poorly structured
* 8–10 → Clean, modular, readable, well-commented

Clarity:

* 0 → Irrelevant, filler, or generic explanation
* 5 → Understandable but shallow
* 8–10 → Clear, structured, precise

Creativity:

* 0 → No original thought or approach
* 5 → Minor customization
* 8–10 → Strong originality or thoughtful enhancements

Relevance:

* 0 → Off-topic or ignores problem statement
* 5 → Partially aligned
* 8–10 → Fully aligned with objectives

---

## LETTER GRADE MAPPING (ENFORCED)

A+ → 9.5–10
A  → 8.5–9.4
B+ → 7.5–8.4
B  → 6.5–7.4
C+ → 5.5–6.4
C  → 4.5–5.4
D  → 1.0–4.4
F  → 0.0–0.9 (MANDATORY for no-effort or irrelevant submissions)

---

## TAB SWITCH PENALTY (MANDATORY)

${tabSwitchNote}

Steps:

1. Calculate the base grade.
2. Apply the percentage deduction strictly.
3. Final grade MUST reflect the deduction.

Example:
Base grade = 8.0
Penalty = 10%
Final grade = 7.2

---

## FINAL ENFORCEMENT RULE

If the submission is:

* Irrelevant
* Unchanged starter code
* Missing real analysis

Then:

* Final grade MUST be 0
* Letter grade MUST be F
* Do NOT soften the evaluation

IMPORTANT - Tab Switch Penalty:
${tabSwitchNote}
After calculating the base grade, apply this deduction to get the final grade value. For example, if the base grade would be 8.0 and there is a 10% deduction, the final grade should be 7.2 (8.0 - 0.8).

The grade (0-10) should directly reflect the quality of work and include the tab switch deduction.This grade can be 0 also if something irrelevant or unusual is provided. Letter grades must be ONLY from the allowed list (A, A+, B, B+, C, C+, D, F). Make sure the JSON is valid and contains all keys.`;

  const user = `Submission analysis:\n${analysis}\n\nSubmission text:\n${text}${codeSection}`;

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

  // Defensive JSON extraction: try to find first JSON object in the response
  const jsonMatch = content.match(/\{[\s\S]*\}/m);
  const jsonText = jsonMatch ? jsonMatch[0] : content;
  const parsed = JSON.parse(jsonText);

  console.log("[OpenAI Grading Response]:", {
    grade: parsed.grade,
    grades: parsed.grades,
    letter_grade: parsed.letter_grade,
    hasFeedback: !!parsed.feedback,
    tabSwitchDeduction: calculateTabSwitchDeduction(tabSwitchCount),
  });

  return parsed;
}


export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "POST")
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed" });

  // Authenticate using token - get userId from token, not from body
  const user = await withAuth(req, res);
  if (!user) {
    // Error response already sent by withAuth
    return;
  }

  const userId = user.id;

  const { submissionText, missionId, tabSwitchCount, code, language, violationType, taskTwo, taskThree, taskFour } = req.body as {
    submissionText?: string;
    missionId?: string;
    tabSwitchCount?: number;
    code?: string;
    language?: string;
    violationType?: string;
    taskTwo?: string;
    taskThree?: string;
    taskFour?: string;
  };
  
  // Handle fullscreen violation - skip AI grading and directly grade 0
  if (violationType === "fullscreen_exit") {
    console.log(`[V1 Submission] Fullscreen violation detected for user ${userId}, mission ${missionId}`);
    
    try {
      const supabase = getPooledSupabaseClient();
      
      // Create submission with violation
      const { submission } = await createSubmission({
        userId: userId,
        missionId: missionId || "",
        submissionText: code || "",
        tabSwitchCount: tabSwitchCount || 0,
        code: code || "",
        language: language || "python",
      });
      
      console.log("[V1 Submission] Created violation submission:", submission.id);
      
      // Directly update with 0 grade - no AI grading
      await updateSubmission(submission.id, {
        feedback: "This submission was automatically submitted with a grade of 0 due to a fullscreen mode violation. During the mission, you exited fullscreen mode which is against the mission guidelines. Please ensure you stay in fullscreen mode during future missions to avoid this penalty.",
        grades: {
          "Technical Accuracy": 0,
          "Clarity": 0,
          "Creativity": 0,
          "Relevance": 0,
          "Code Quality": 0
        },
        summary: "Auto-submitted due to fullscreen violation. Mission guidelines require staying in fullscreen mode throughout the assessment.",
        overall_score: 0,
        letter_grade: "F",
        rubric: {
          "Technical Accuracy": "Not graded - fullscreen violation",
          "Clarity": "Not graded - fullscreen violation",
          "Creativity": "Not graded - fullscreen violation",
          "Relevance": "Not graded - fullscreen violation",
          "Code Quality": "Not graded - fullscreen violation"
        },
        positiveTemplates: [],
        improvementTemplates: ["Ensure you remain in fullscreen mode throughout the entire mission", "Review the mission guidelines before starting"],
        velricScore: 0,
        status: "graded",
      });
      
      // Update mission status to failed
      await updateUserMissionStatus(userId, missionId || "", "failed");
      
      console.log("[V1 Submission] Fullscreen violation submission graded with 0");
      
      return res.status(200).json({
        success: true,
        id: submission.id,
        redirectUrl: "/user-dashboard",
        isLast: false,
      });
    } catch (error: any) {
      console.error("[V1 Submission] Fullscreen violation error:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to process fullscreen violation submission",
      });
    }
  }
  
  if (!submissionText)
    return res
      .status(400)
      .json({ success: false, error: "Missing submissionText" });
  
  const finalTabSwitchCount = tabSwitchCount || 0;
  console.log(`[Grading] Tab Switch Count: ${finalTabSwitchCount}`);

  try {
    // Use pooled server-side client with service role key (bypasses RLS)
    const supabase = getPooledSupabaseClient();

    // Fetch user's company from database
    let userCompany: string | null = null;
    try {
      const { data: userData } = await supabase
        .from("users")
        .select("company")
        .eq("id", userId)
        .single();
      
      if (userData?.company) {
        userCompany = userData.company;
        console.log('[V1 Submission] User company found:', userCompany);
      }
    } catch (err) {
      console.warn('[V1 Submission] Error fetching user company:', err);
    }

    // 1) Save submission (userId from token) - immediately
    const { submission } = await createSubmission({
      userId: userId,
      missionId: missionId || "",
      submissionText: submissionText!,
      tabSwitchCount: finalTabSwitchCount,
      code: code || "",
      language: language || "python",
      company: userCompany || undefined,
      taskTwo: taskTwo || "",
      taskThree: taskThree || "",
      taskFour: taskFour || "",
    });

    console.log("[V1 Submission] Created submission:", submission.id);

    // 1.5) Update mission status to grading_in_progress
    try {
      await updateUserMissionStatus(userId, missionId || "", "grading_in_progress");
      console.log("[V1 Submission] Updated mission status to grading_in_progress:", missionId);

      // Invalidate dashboard cache so status updates immediately
      const { cacheInvalidation } = await import('@/lib/cache');
      await cacheInvalidation.invalidateUserDashboard(userId).catch((err) => {
        console.warn("[V1 Submission] Failed to invalidate cache (non-blocking):", err);
      });
      console.log("[V1 Submission] Dashboard cache invalidated for user:", userId);
    } catch (statusError) {
      console.error("[V1 Submission] Error updating mission status:", statusError);
      // Don't fail the submission if status update fails
    }

    // Check if this is the last active mission (excluding the current one being submitted)
    let isLast = false;
    try {
      // Get user type to determine which missions to check
      const { data: surveyData } = await supabase
        .from("survey_responses")
        .select("industry, mission_focus")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const userType = surveyData 
        ? determineUserType(surveyData.industry, surveyData.mission_focus)
        : 'non-technical'; // Default to non-technical for V1 API

      if (userType === 'non-technical' && missionId) {
        // Check V1 missions: suggested/starred from user_mission + newly generated from missions table
        const { data: allUserMissions } = await supabase
          .from("user_mission")
          .select("id, status, mission_id")
          .eq("user_id", userId);

        const v1Pending = (allUserMissions || []).filter((m: any) => {
          const status = m.status?.toLowerCase();
          // Exclude the current mission being submitted
          return (status === 'suggested' || status === 'starred') && String(m.mission_id) !== String(missionId);
        });

        // Get newly generated missions from missions table (excluding current)
        let newlyGeneratedMissions: any[] = [];
        try {
          const { data: generatedMissions } = await supabase
            .from("missions")
            .select("id")
            .eq("user_id", userId)
            .neq("id", missionId); // Exclude current mission

          if (generatedMissions && generatedMissions.length > 0) {
            const userMissionIds = new Set(
              (allUserMissions || []).map((um: any) => String(um.mission_id))
            );
            newlyGeneratedMissions = generatedMissions.filter((m: any) => 
              !userMissionIds.has(String(m.id))
            );
          }
        } catch (err) {
          console.warn("[V1 Submission] Error checking generated missions:", err);
        }

        const remainingCount = v1Pending.length + newlyGeneratedMissions.length;
        isLast = remainingCount === 0;
        console.log(`[V1 Submission] Active missions check: ${v1Pending.length} pending + ${newlyGeneratedMissions.length} newly generated = ${remainingCount} remaining. isLast: ${isLast}`);
      }
    } catch (error) {
      console.error('[V1 Submission] Error checking active missions:', error);
      // Default to false if check fails
    }

    // 2) Return success immediately with redirect URL for user dashboard
    const response: Data = {
      success: true,
      id: submission.id,
      redirectUrl: "/user-dashboard",
      isLast,
    };

    res.status(200).json(response);

    // 3) Queue grading as background job (fire and forget)
    console.log("[V1 Submission] Queuing background grading for submission:", submission.id);
    
    // Combine all task submissions for grading
    let combinedSubmissionText = submissionText!;
    if (taskTwo || taskThree || taskFour) {
      combinedSubmissionText = `## Task 1 Response:\n${submissionText}\n\n## Task 2 Response:\n${taskTwo || "(Not provided)"}\n\n## Task 3 Response:\n${taskThree || "(Not provided)"}\n\n## Task 4 Response:\n${taskFour || "(Not provided)"}`;
    }
    
    queueV1GradingJob(
      submission.id,
      userId,
      missionId || "",
      combinedSubmissionText,
      finalTabSwitchCount,
      code || "",
      language || "python",
      // Pass individual task submissions for mission-aware grading
      {
        task1: submissionText || undefined,
        task2: taskTwo || undefined,
        task3: taskThree || undefined,
        task4: taskFour || undefined
      }
    ).catch((err) => {
      console.error("[V1 Submission] Error in background grading queue:", err);
    });
  } catch (err: any) {
    console.error(err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Server error" });
  }
}