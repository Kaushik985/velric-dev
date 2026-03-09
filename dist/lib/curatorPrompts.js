"use strict";
/**
 * Curator Prompts for AI-Assisted Blueprint Creation
 *
 * These prompts help curators create blueprints faster by analyzing code
 * and suggesting concepts, errors, and breaking strategies.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BLUEPRINT_ANALYZER_PROMPT = void 0;
exports.buildBlueprintAnalyzerPrompt = buildBlueprintAnalyzerPrompt;
exports.BLUEPRINT_ANALYZER_PROMPT = `You are a coding education expert analyzing code to create educational debugging missions.

## CODE TO ANALYZE
\`\`\`{{LANGUAGE}}
{{CODE}}
\`\`\`

## YOUR TASK
Analyze this code and suggest educational debugging missions:

1. **Primary Concept**: What is the MAIN programming concept this code demonstrates?
   - Examples: "Async/Await Error Handling", "Array Mutation", "Closure Scope"
   - Be specific and educational

2. **Learning Objectives**: What should a student learn by debugging this code?

3. **Potential Target Errors**: Suggest 3-5 realistic errors that:
   - Are related to the concept
   - Would appear in terminal/console output
   - Have distinctive error messages
   - Are educational (not just typos)

For each error, provide:
- Error name (exact string to match)
- Regex pattern to detect it in output
- Breaking strategy (how to introduce this error)
- Difficulty level (beginner/intermediate/advanced)
- Why this error teaches the concept

## RESPONSE FORMAT (JSON only):
{
  "concept": {
    "name": "Async/Await Error Handling",
    "description": "Understanding how to properly handle errors in async operations",
    "learningObjectives": [
      "Understand promise rejection handling",
      "Know when to use try/catch vs .catch()",
      "Recognize unhandled promise rejection errors"
    ]
  },
  "suggestedErrors": [
    {
      "targetError": "UnhandledPromiseRejection",
      "errorPattern": "UnhandledPromiseRejection|Unhandled promise rejection",
      "breakingStrategy": "Remove the try/catch block from the async function",
      "difficulty": "beginner",
      "reasoning": "This is the most common async error beginners encounter"
    },
    {
      "targetError": "TypeError: Cannot read property",
      "errorPattern": "TypeError.*Cannot read property|Cannot read properties of",
      "breakingStrategy": "Return null instead of the expected object",
      "difficulty": "intermediate",
      "reasoning": "Teaches defensive programming and null checking"
    }
  ]
}

IMPORTANT: Return ONLY valid JSON. Do not include any markdown code fences, explanatory text, or comments.`;
/**
 * Build the blueprint analyzer prompt with actual code and language
 *
 * @param code - The working code to analyze
 * @param language - Programming language (javascript, typescript, python, etc.)
 * @returns Completed prompt ready for Claude
 */
function buildBlueprintAnalyzerPrompt(code, language) {
    return exports.BLUEPRINT_ANALYZER_PROMPT
        .replace('{{CODE}}', code)
        .replace('{{LANGUAGE}}', language);
}
