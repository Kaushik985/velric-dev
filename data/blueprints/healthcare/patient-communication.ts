import { Blueprint } from '@/types/blueprint';

export const patientCommunication: Blueprint = {
  id: 'bp_healthcare_comm_001',
  name: 'Patient Communication Challenge',
  slug: 'patient-communication',
  description: 'Write a professional and empathetic response to a patient concern, demonstrating effective healthcare communication skills.',

  category: 'healthcare',
  subcategory: 'communication',
  language: 'english',
  framework: undefined,
  difficulty: 'beginner',
  missionType: 'written_response',

  // Empty code fields (not used for non-technical missions)
  code: '',
  codeFilename: '',
  testCode: '',
  testFilename: '',
  testFramework: 'jest',
  expectedTestCount: 0,
  taskDescription: '',
  testDescriptions: [],
  targetFunctions: [],

  nonTechnicalContent: {
    writtenPrompt: {
      prompt: `## Scenario

You work as a {{yourRole}} at {{facilityName}}, a {{facilityType}}. You have received the following message from a patient:

---

**From:** {{patientName}}
**Subject:** {{emailSubject}}

Dear {{facilityName}} Team,

{{patientConcern}}

I am very {{patientEmotion}} about this situation and would appreciate a prompt response.

Sincerely,
{{patientName}}

---

## Your Task

Write a professional, empathetic response to this patient that:

1. **Acknowledges** their concern and validates their feelings
2. **Addresses** the specific issue they raised
3. **Provides** clear next steps or resolution
4. **Maintains** HIPAA compliance (don't include specific PHI in your response)
5. **Offers** additional support or resources if appropriate

Your response should demonstrate:
- Professional healthcare communication standards
- Empathy and patient-centered care
- Clear and accessible language (avoid medical jargon)
- Appropriate tone for the situation
`,
      wordCountMin: 200,
      wordCountMax: 400,
      responseType: 'memo',
    },
    gradingRubric: {
      criteria: [
        {
          name: 'Empathy & Patient-Centeredness',
          weight: 0.30,
          description: 'Demonstrates genuine understanding and concern for the patient',
          rubricLevels: {
            excellent: 'Exceptionally empathetic response that validates patient feelings and creates trust',
            good: 'Shows clear empathy and acknowledges patient concerns appropriately',
            satisfactory: 'Basic empathy present but could be more genuine or specific',
            needsImprovement: 'Lacks empathy, dismissive, or overly clinical tone',
          },
        },
        {
          name: 'Problem Resolution',
          weight: 0.25,
          description: 'Effectively addresses the issue and provides clear next steps',
          rubricLevels: {
            excellent: 'Provides comprehensive solution with clear, actionable steps and follow-up plan',
            good: 'Addresses the issue well with reasonable next steps',
            satisfactory: 'Attempts to address issue but lacks clarity or completeness',
            needsImprovement: 'Fails to adequately address the patient concern',
          },
        },
        {
          name: 'Professional Standards',
          weight: 0.25,
          description: 'Maintains HIPAA compliance and professional healthcare communication standards',
          rubricLevels: {
            excellent: 'Fully compliant with privacy standards and exemplifies professional communication',
            good: 'Maintains appropriate professional standards throughout',
            satisfactory: 'Generally professional but minor issues present',
            needsImprovement: 'Contains compliance issues or unprofessional elements',
          },
        },
        {
          name: 'Writing Quality',
          weight: 0.20,
          description: 'Clear, accessible language appropriate for patient communication',
          rubricLevels: {
            excellent: 'Exceptionally clear, well-organized, and accessible to general audience',
            good: 'Clear and professional with appropriate language choices',
            satisfactory: 'Understandable but could be clearer or contains some jargon',
            needsImprovement: 'Unclear, disorganized, or uses excessive medical jargon',
          },
        },
      ],
    },
  },

  storyTemplate: {
    titleTemplate: 'Patient Response at {{facilityName}}',
    descriptionTemplate: 'Write a professional response to a patient concern at {{facilityName}}.',
    contextTemplate: 'You are a {{yourRole}} handling patient communications at {{facilityName}}.',
    variables: [
      { name: 'facilityName', type: 'company', options: ['Sunrise Medical Center', 'Valley Healthcare', 'Community Wellness Clinic'] },
      { name: 'facilityType', type: 'custom', options: ['community health center', 'outpatient clinic', 'specialty practice'] },
      { name: 'yourRole', type: 'custom', options: ['Patient Services Coordinator', 'Healthcare Administrator', 'Patient Experience Manager'] },
      { name: 'patientName', type: 'custom', options: ['Sarah Mitchell', 'James Rodriguez', 'Emily Chen'] },
      { name: 'emailSubject', type: 'custom', options: [
        'Concern About Recent Visit Experience',
        'Billing Question and Frustration',
        'Difficulty Scheduling Follow-up Appointment'
      ]},
      { name: 'patientConcern', type: 'custom', options: [
        'I visited your facility last week for a routine check-up and was kept waiting for over 90 minutes past my scheduled appointment time. When I finally saw the doctor, the visit felt rushed and I didn\'t get a chance to ask all my questions. I understand that healthcare is busy, but I took time off work for this appointment and feel my time was not respected.',
        'I recently received a bill for $450 that I believe should have been covered by my insurance. When I called your billing department, I was transferred three times and ultimately disconnected. I have been trying to resolve this for two weeks now with no success. This is causing me significant stress.',
        'I was told I need a follow-up appointment within two weeks of my procedure, but when I called to schedule, I was told the next available appointment is in six weeks. The nurse at my visit emphasized how important this follow-up is, and now I\'m worried about the gap in my care. No one seems to be able to help me.'
      ]},
      { name: 'patientEmotion', type: 'custom', options: ['frustrated', 'concerned', 'disappointed'] },
    ],
  },

  skills: ['Patient Communication', 'Healthcare Writing', 'Conflict Resolution', 'Empathy', 'Professional Correspondence'],
  industries: ['Healthcare & Medical'],

  author: 'Velric Team',
  version: 1,
  isActive: true,

  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
