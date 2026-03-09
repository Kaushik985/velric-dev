import { Blueprint } from '@/types/blueprint';

export const patientSafetyCaseStudy: Blueprint = {
  id: 'bp_healthcare_safety_case_001',
  name: 'Patient Safety Incident Analysis',
  slug: 'patient-safety-case-study',
  description: 'Analyze a patient safety incident scenario and develop recommendations for preventing future occurrences.',

  category: 'healthcare',
  subcategory: 'patient-safety',
  language: 'english',
  framework: undefined,
  difficulty: 'intermediate',
  missionType: 'case_study',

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
    document: {
      title: 'Medication Error Incident Report',
      documentType: 'case_study',
      content: `# Case Study: Medication Administration Error

## Background
{{hospitalName}} is a {{hospitalSize}}-bed {{hospitalType}} serving {{region}}. The hospital has recently implemented a new electronic health records (EHR) system and barcode medication administration (BCMA) technology.

## The Incident
On {{incidentDate}}, a medication error occurred in the {{department}} unit involving a {{patientAge}}-year-old patient admitted for {{admissionReason}}.

### Timeline of Events

**06:00 AM** - Day shift nurse (Nurse A) receives handoff from night shift. Patient is due for morning medications including:
- {{medication1}} - {{dose1}}
- {{medication2}} - {{dose2}}
- {{medication3}} - {{dose3}}

**06:45 AM** - Nurse A retrieves medications from the automated dispensing cabinet (ADC). The BCMA system shows a scanner malfunction alert.

**07:00 AM** - Due to time pressure (multiple patients with morning medications), Nurse A decides to bypass the barcode scanning and manually document medication administration.

**07:15 AM** - Nurse A administers medications to the patient. Unknown to the nurse, the patient has a documented allergy to {{medication2}} in the EHR, which would have triggered an alert if the BCMA scan had been completed.

**08:30 AM** - Patient develops symptoms including {{symptom1}}, {{symptom2}}, and {{symptom3}}.

**09:00 AM** - Rapid Response Team is called. Patient is transferred to ICU.

**10:00 AM** - Patient is stabilized. Investigation reveals the medication error.

## Contributing Factors Identified
1. BCMA scanner malfunction
2. High patient-to-nurse ratio during morning medication pass
3. Time pressure to complete medication administration
4. Bypass of safety technology
5. Allergy information was in EHR but not on patient's wristband

## Your Role
You are a {{yourRole}} assigned to analyze this incident and develop recommendations.

## Available Data
- Unit had 8 patients with 1 RN during the incident
- Average time for medication administration with BCMA: 12 minutes per patient
- Morning medication window: 06:00 - 09:00 AM
- BCMA scanner malfunction rate: 3% of attempts
- Similar "workaround" behaviors have been reported 15 times in the past month
`,
    },
    questions: [
      {
        id: 'cs_q1',
        questionText: 'Using a root cause analysis approach, identify and explain at least 3 system-level factors (not individual blame) that contributed to this incident.',
        questionType: 'long_answer',
        points: 25,
        sampleAnswerPoints: [
          'Technology reliability issues (BCMA malfunction rate)',
          'Inadequate staffing ratios during high-workload periods',
          'Time pressure and workflow design issues',
          'Lack of backup processes when technology fails',
          'Incomplete safety redundancies (allergy not on wristband)',
          'Culture that may normalize workarounds',
        ],
      },
      {
        id: 'cs_q2',
        questionText: 'What immediate actions should be taken following discovery of this incident? List at least 4 specific actions in order of priority.',
        questionType: 'long_answer',
        points: 20,
        sampleAnswerPoints: [
          'Ensure patient safety and provide appropriate treatment',
          'Complete incident report documentation',
          'Notify attending physician and care team',
          'Preserve evidence (medication records, EHR logs)',
          'Notify quality/safety department',
          'Support the involved staff member',
          'Review other patients cared for by same nurse',
        ],
      },
      {
        id: 'cs_q3',
        questionText: 'Develop 3 specific, actionable recommendations to prevent similar incidents. For each recommendation, describe the implementation approach and how you would measure its effectiveness.',
        questionType: 'long_answer',
        points: 30,
        sampleAnswerPoints: [
          'Improve BCMA reliability with backup scanners and maintenance protocols',
          'Adjust staffing during peak medication administration times',
          'Create clear escalation protocols when technology fails',
          'Add allergy alerts to patient wristbands as redundant safety check',
          'Implement just culture approach to encourage reporting of workarounds',
          'Include measurable outcomes and timeline for each recommendation',
        ],
      },
      {
        id: 'cs_q4',
        questionText: 'How would you communicate this incident and the improvement plan to: (a) the patient and family, (b) unit staff, and (c) hospital leadership? Outline key messages for each audience.',
        questionType: 'long_answer',
        points: 25,
        sampleAnswerPoints: [
          'Patient/family: Honest disclosure, apology, explanation of what happened and corrective actions',
          'Staff: Non-punitive, focus on system improvements, request for input',
          'Leadership: Data-driven, resource implications, timeline, metrics for success',
          'Appropriate level of detail for each audience',
          'Focus on transparency and improvement commitment',
        ],
      },
    ],
    gradingRubric: {
      criteria: [
        {
          name: 'Systems Thinking',
          weight: 0.25,
          description: 'Ability to identify system-level factors rather than individual blame',
          rubricLevels: {
            excellent: 'Demonstrates comprehensive understanding of complex system interactions and latent conditions',
            good: 'Identifies multiple system factors with reasonable analysis',
            satisfactory: 'Recognizes some system factors but may focus too much on individual error',
            needsImprovement: 'Primarily focuses on individual blame rather than system issues',
          },
        },
        {
          name: 'Patient Safety Knowledge',
          weight: 0.25,
          description: 'Understanding of patient safety principles and best practices',
          rubricLevels: {
            excellent: 'Shows deep knowledge of patient safety science and evidence-based practices',
            good: 'Demonstrates solid understanding of key patient safety concepts',
            satisfactory: 'Basic awareness of patient safety principles',
            needsImprovement: 'Limited understanding of patient safety fundamentals',
          },
        },
        {
          name: 'Practical Recommendations',
          weight: 0.30,
          description: 'Quality and feasibility of improvement recommendations',
          rubricLevels: {
            excellent: 'Provides specific, actionable, measurable recommendations with clear implementation plans',
            good: 'Offers practical recommendations with some implementation details',
            satisfactory: 'Suggestions are reasonable but lack specificity or feasibility considerations',
            needsImprovement: 'Recommendations are vague or impractical',
          },
        },
        {
          name: 'Communication',
          weight: 0.20,
          description: 'Quality of written communication and audience awareness',
          rubricLevels: {
            excellent: 'Clear, professional, and appropriately tailored communication for different audiences',
            good: 'Generally clear communication with appropriate tone',
            satisfactory: 'Adequate communication but may miss audience considerations',
            needsImprovement: 'Unclear or inappropriate communication style',
          },
        },
      ],
    },
  },

  storyTemplate: {
    titleTemplate: 'Patient Safety Analysis at {{hospitalName}}',
    descriptionTemplate: 'Analyze a medication error incident at {{hospitalName}} and develop prevention strategies.',
    contextTemplate: 'You are a {{yourRole}} tasked with analyzing this patient safety incident and making recommendations.',
    variables: [
      { name: 'hospitalName', type: 'company', options: ['Metro General Hospital', 'Valley Medical Center', 'Community Health System'] },
      { name: 'hospitalSize', type: 'custom', options: ['250', '450', '600'] },
      { name: 'hospitalType', type: 'custom', options: ['teaching hospital', 'community hospital', 'regional medical center'] },
      { name: 'region', type: 'custom', options: ['the greater metropolitan area', 'a rural community', 'suburban residents'] },
      { name: 'department', type: 'custom', options: ['Medical-Surgical', 'Cardiac Care', 'Orthopedic'] },
      { name: 'yourRole', type: 'custom', options: ['Quality Improvement Coordinator', 'Nurse Manager', 'Patient Safety Officer'] },
      { name: 'incidentDate', type: 'custom', options: ['March 15, 2024', 'April 22, 2024', 'May 8, 2024'] },
      { name: 'patientAge', type: 'custom', options: ['68', '55', '72'] },
      { name: 'admissionReason', type: 'custom', options: ['pneumonia', 'hip replacement recovery', 'CHF exacerbation'] },
      { name: 'medication1', type: 'custom', options: ['Lisinopril 10mg', 'Metoprolol 25mg', 'Amlodipine 5mg'] },
      { name: 'dose1', type: 'custom', options: ['once daily', 'twice daily', 'once daily'] },
      { name: 'medication2', type: 'custom', options: ['Penicillin 500mg', 'Sulfa antibiotic', 'Cephalosporin'] },
      { name: 'dose2', type: 'custom', options: ['every 6 hours', 'twice daily', 'every 8 hours'] },
      { name: 'medication3', type: 'custom', options: ['Heparin 5000 units', 'Enoxaparin 40mg', 'Aspirin 81mg'] },
      { name: 'dose3', type: 'custom', options: ['subcutaneous', 'subcutaneous', 'once daily'] },
      { name: 'symptom1', type: 'custom', options: ['hives', 'difficulty breathing', 'swelling'] },
      { name: 'symptom2', type: 'custom', options: ['rapid heart rate', 'low blood pressure', 'facial swelling'] },
      { name: 'symptom3', type: 'custom', options: ['anxiety', 'chest tightness', 'nausea'] },
    ],
  },

  skills: ['Root Cause Analysis', 'Patient Safety', 'Quality Improvement', 'Healthcare Leadership', 'Critical Thinking'],
  industries: ['Healthcare & Medical'],

  author: 'Velric Team',
  version: 1,
  isActive: true,

  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
