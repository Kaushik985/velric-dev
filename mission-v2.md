This is your Velric V2 Implementation Plan. It is designed to be a "Source of Truth" document that you can share with your team or use as a checklist for your development session.

🚀 Velric V2: The Hybrid Mutation Plan
1. The Core Philosophy
We are moving away from "Pure AI Generation" (unreliable, vague, hallucination-prone) to "Hybrid Mutation" (personalized, verified, scalable). We use Claude 3.5 Sonnet as the engine because of its superior logic and ability to follow strict structural constraints.

2. The Role-Specific "Blueprint" Strategy
We maintain a library of "Gold Blueprints" (working code + passing tests). When a mission starts, the AI "Reskins" and "Sabotages" the blueprint based on the user's career path.

Role	Blueprint Example	AI Reskin (Personalization)
Backend	Auth Middleware / API Wrapper	High-Frequency Trading API / Medical Data Handler
Frontend	Search Filter / State Manager	Real-time Crypto Dashboard / E-commerce Product Grid
Mobile	Local DB Sync / API Fetcher	Fitness Tracker Sync / Social Media Feed Handler
DevOps	CI/CD YAML / K8s Config	Multi-region Auto-scaler / Secret Management Script

Export to Sheets

3. Technical Architecture & Scalability
A. Avoiding Hallucinations (Targeted Edits)
The Constraint: We only allow the AI to edit specific "target functions" or logic blocks.

The Filter: Every generated mission is internally executed against the Gold Tests.

Success Condition: If the tests FAIL, the mission is verified as a "good challenge." If the structure is broken (syntax error), the mission is discarded instantly.

B. The "Run" Button (Execution Engine)
Frontend: Executed in the user's browser via Web Workers. (Cost: $0)

Backend/DevOps/Mobile: Executed via Serverless Sandboxes (E2B or Cloudflare Workers). These spin up in milliseconds and charge only for the execution duration. (Cost: Fractions of a cent)

C. The Grading Logic
The Floor (Accuracy): Automated unit tests give a hard Pass/Fail.

The Ceiling (Signal): AI analyzes the successful fix for Partial Credit, architecture quality, security, and best practices.

4. Required Assets Checklist
A. The "Gold" Library (Initial 10-20 Snippets)
You need verified snippets for the following categories:

[ ] Backend: Node.js Express route, Python FastAPI endpoint.

[ ] Frontend: React useEffect data fetcher, Vanilla JS event handler.

[ ] DevOps: Basic Dockerfile, GitHub Action YAML, Shell script for backups.

[ ] Mobile: Swift/Kotlin JSON parsing utility.

B. API Keys & Infrastructure
[ ] Claude 3.5 Sonnet API Key: The primary logic engine.

[ ] E2B or Judge0 API Key: The sandbox for code execution.

[ ] Database Schema Update: Add fields for blueprint_id, is_verified, and test_suite.

C. Prompt Engineering Files
[ ] The Saboteur Prompt: Instructions for Claude to break code without destroying the structure.

[ ] The Personalizer Prompt: Instructions for Claude to reskin variable names/stories based on user interests.

[ ] The Grader Prompt: Instructions for GPT-4o to provide nuanced feedback after tests pass.

5. Immediate Next Steps
Draft the "Master Prompts": Create the core instructions for Claude 3.5 Sonnet.

Seed the Library: Manually pick 5 "Gold" snippets to use for the Saturday Beta.

Integrate Sandbox: Connect the backend to E2B/Judge0 so the "Run" button actually returns terminal output.

Would you like me to draft the "Master Prompt" for Claude that handles the "Reskinning" and "Sabotage" in a single pass?