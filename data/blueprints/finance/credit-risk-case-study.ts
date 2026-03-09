import { Blueprint } from '@/types/blueprint';

export const creditRiskCaseStudy: Blueprint = {
  id: 'bp_finance_credit_case_001',
  name: 'Credit Risk Assessment Case Study',
  slug: 'credit-risk-case-study',
  description: 'Analyze a business loan application and make a credit decision based on financial data and risk factors.',

  category: 'finance',
  subcategory: 'credit-analysis',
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
      title: 'Business Loan Application Analysis',
      documentType: 'case_study',
      content: `# Credit Analysis Case Study

## Loan Application Summary

**Applicant:** {{companyName}}
**Industry:** {{industry}}
**Years in Business:** {{yearsInBusiness}}
**Loan Request:** \${{loanAmount}}
**Purpose:** {{loanPurpose}}
**Requested Term:** {{loanTerm}} months
**Collateral Offered:** {{collateral}}

---

## Company Background

{{companyName}} is a {{companyType}} that has been operating for {{yearsInBusiness}} years. The company is owned by {{ownerName}}, who has {{ownerExperience}} years of industry experience. The business employs {{employees}} full-time employees.

**Business Model:** {{businessModel}}

**Key Customers:** {{keyCustomers}}

---

## Financial Summary (Last 3 Years)

### Income Statement Data (in thousands)

| Metric | Year 1 | Year 2 | Year 3 (Current) |
|--------|--------|--------|------------------|
| Revenue | \${{rev1}} | \${{rev2}} | \${{rev3}} |
| Gross Profit | \${{gp1}} | \${{gp2}} | \${{gp3}} |
| Operating Expenses | \${{opex1}} | \${{opex2}} | \${{opex3}} |
| Net Income | \${{ni1}} | \${{ni2}} | \${{ni3}} |
| EBITDA | \${{ebitda1}} | \${{ebitda2}} | \${{ebitda3}} |

### Balance Sheet Snapshot (Current Year)

| Assets | | Liabilities & Equity | |
|--------|---|---------------------|---|
| Cash & Equivalents | \${{cash}} | Accounts Payable | \${{ap}} |
| Accounts Receivable | \${{ar}} | Short-term Debt | \${{std}} |
| Inventory | \${{inventory}} | Long-term Debt | \${{ltd}} |
| Fixed Assets (Net) | \${{fixedAssets}} | Total Liabilities | \${{totalLiab}} |
| **Total Assets** | **\${{totalAssets}}** | **Total Equity** | **\${{equity}}** |

### Key Financial Ratios

| Ratio | Value | Industry Average |
|-------|-------|------------------|
| Current Ratio | {{currentRatio}} | {{indCurrentRatio}} |
| Debt-to-Equity | {{debtEquity}} | {{indDebtEquity}} |
| Interest Coverage | {{interestCoverage}} | {{indInterestCoverage}} |
| Gross Margin | {{grossMargin}}% | {{indGrossMargin}}% |
| Net Profit Margin | {{netMargin}}% | {{indNetMargin}}% |
| DSO (Days Sales Outstanding) | {{dso}} days | {{indDso}} days |
| Inventory Turnover | {{invTurnover}}x | {{indInvTurnover}}x |

---

## Additional Information

**Credit History:**
- Business credit score: {{creditScore}}
- Owner personal credit score: {{personalCredit}}
- {{creditHistory}}

**Existing Debt:**
{{existingDebt}}

**Market Conditions:**
{{marketConditions}}

**Risk Factors:**
{{riskFactors}}

---

## Your Role

You are a {{yourRole}} at {{bankName}}. Review this application and provide your credit recommendation.
`,
    },
    questions: [
      {
        id: 'cr_q1',
        questionText: 'Analyze the applicant\'s financial trends over the 3-year period. What strengths and concerns do you identify? Support your analysis with specific ratios and metrics.',
        questionType: 'long_answer',
        points: 25,
        sampleAnswerPoints: [
          'Revenue growth trend analysis',
          'Profitability trend analysis (margins)',
          'Working capital and liquidity assessment',
          'Debt levels and coverage ratios',
          'Comparison to industry benchmarks',
          'Specific concerns based on data',
        ],
      },
      {
        id: 'cr_q2',
        questionText: 'Calculate the Debt Service Coverage Ratio (DSCR) for the proposed loan. Show your work and explain whether this is acceptable for lending.',
        questionType: 'long_answer',
        points: 20,
        sampleAnswerPoints: [
          'DSCR formula: Net Operating Income / Total Debt Service',
          'Calculation showing annual debt service for new loan',
          'DSCR result interpretation',
          'Comparison to minimum acceptable DSCR (typically 1.25x)',
          'Assessment of coverage adequacy',
        ],
      },
      {
        id: 'cr_q3',
        questionText: 'Identify and assess at least 4 key risk factors for this loan. For each risk, describe potential mitigation strategies.',
        questionType: 'long_answer',
        points: 25,
        sampleAnswerPoints: [
          'Industry/market risks',
          'Financial risks (leverage, liquidity)',
          'Operational risks',
          'Management/key person risks',
          'Collateral adequacy',
          'Specific mitigation strategies for each',
        ],
      },
      {
        id: 'cr_q4',
        questionText: 'Make your final credit recommendation: Approve, Approve with Conditions, or Decline. Provide detailed justification and, if approving, specify any conditions or covenants you would require.',
        questionType: 'long_answer',
        points: 30,
        sampleAnswerPoints: [
          'Clear recommendation with rationale',
          'Summary of key supporting factors',
          'If approved: specific conditions/covenants',
          'Loan structure recommendations (amount, term, rate)',
          'Monitoring requirements',
          'If declined: specific reasons and what would change decision',
        ],
      },
    ],
    gradingRubric: {
      criteria: [
        {
          name: 'Financial Analysis',
          weight: 0.30,
          description: 'Accuracy and depth of financial analysis',
          rubricLevels: {
            excellent: 'Comprehensive, accurate analysis using multiple metrics with industry context',
            good: 'Solid analysis with appropriate use of key ratios',
            satisfactory: 'Basic analysis with some relevant metrics',
            needsImprovement: 'Superficial or inaccurate financial analysis',
          },
        },
        {
          name: 'Risk Assessment',
          weight: 0.25,
          description: 'Quality of risk identification and mitigation strategies',
          rubricLevels: {
            excellent: 'Thorough risk assessment with practical, well-reasoned mitigation strategies',
            good: 'Good risk identification with reasonable mitigations',
            satisfactory: 'Identifies obvious risks with basic mitigations',
            needsImprovement: 'Fails to identify key risks or proposes unrealistic mitigations',
          },
        },
        {
          name: 'Credit Decision',
          weight: 0.30,
          description: 'Quality of final recommendation and supporting rationale',
          rubricLevels: {
            excellent: 'Well-supported decision with comprehensive conditions and clear rationale',
            good: 'Sound decision with good supporting logic',
            satisfactory: 'Reasonable decision but lacks depth in justification',
            needsImprovement: 'Decision not supported by analysis or illogical',
          },
        },
        {
          name: 'Professional Communication',
          weight: 0.15,
          description: 'Clarity and professionalism of written response',
          rubricLevels: {
            excellent: 'Clear, professional, well-organized credit memo format',
            good: 'Generally clear and professional',
            satisfactory: 'Understandable but could be better organized',
            needsImprovement: 'Unclear or unprofessional presentation',
          },
        },
      ],
    },
  },

  storyTemplate: {
    titleTemplate: 'Credit Analysis: {{companyName}}',
    descriptionTemplate: 'Analyze a business loan application for {{companyName}} and make a credit decision.',
    contextTemplate: 'You are a {{yourRole}} at {{bankName}} reviewing this loan application.',
    variables: [
      { name: 'companyName', type: 'company', options: ['Midwest Manufacturing Co.', 'TechSolutions Inc.', 'Green Valley Distributors'] },
      { name: 'bankName', type: 'company', options: ['First National Bank', 'Commerce Bank', 'Regional Business Lending'] },
      { name: 'yourRole', type: 'custom', options: ['Credit Analyst', 'Loan Officer', 'Commercial Lending Associate'] },
      { name: 'industry', type: 'custom', options: ['Manufacturing', 'IT Services', 'Wholesale Distribution'] },
      { name: 'yearsInBusiness', type: 'custom', options: ['8', '12', '5'] },
      { name: 'loanAmount', type: 'custom', options: ['500,000', '750,000', '1,200,000'] },
      { name: 'loanPurpose', type: 'custom', options: ['Equipment purchase and working capital', 'Facility expansion', 'Inventory financing and growth capital'] },
      { name: 'loanTerm', type: 'custom', options: ['60', '84', '48'] },
      { name: 'collateral', type: 'custom', options: ['Equipment and inventory', 'Commercial real estate', 'Accounts receivable and inventory'] },
      { name: 'companyType', type: 'custom', options: ['manufacturing company', 'technology services firm', 'wholesale distribution company'] },
      { name: 'ownerName', type: 'custom', options: ['Robert Chen', 'Sarah Martinez', 'Michael Thompson'] },
      { name: 'ownerExperience', type: 'custom', options: ['20', '15', '25'] },
      { name: 'employees', type: 'custom', options: ['45', '28', '62'] },
      { name: 'businessModel', type: 'custom', options: [
        'B2B manufacturer of precision components with long-term contracts',
        'Managed IT services provider with recurring revenue model',
        'Regional distributor of industrial supplies to contractors'
      ]},
      { name: 'keyCustomers', type: 'custom', options: [
        'Top 3 customers represent 35% of revenue; 10+ year relationships',
        'Diverse client base of 150+ SMBs; no single customer > 5%',
        'Mix of large contractors (40%) and small businesses (60%)'
      ]},
      // Financial data would be populated dynamically
      { name: 'rev1', type: 'custom', options: ['2,800', '1,500', '4,200'] },
      { name: 'rev2', type: 'custom', options: ['3,100', '1,750', '4,500'] },
      { name: 'rev3', type: 'custom', options: ['3,400', '2,100', '4,800'] },
      { name: 'gp1', type: 'custom', options: ['980', '600', '840'] },
      { name: 'gp2', type: 'custom', options: ['1,085', '700', '900'] },
      { name: 'gp3', type: 'custom', options: ['1,190', '840', '960'] },
      { name: 'opex1', type: 'custom', options: ['700', '450', '600'] },
      { name: 'opex2', type: 'custom', options: ['750', '500', '640'] },
      { name: 'opex3', type: 'custom', options: ['800', '550', '680'] },
      { name: 'ni1', type: 'custom', options: ['180', '90', '140'] },
      { name: 'ni2', type: 'custom', options: ['215', '130', '160'] },
      { name: 'ni3', type: 'custom', options: ['250', '190', '180'] },
      { name: 'ebitda1', type: 'custom', options: ['320', '180', '280'] },
      { name: 'ebitda2', type: 'custom', options: ['365', '230', '310'] },
      { name: 'ebitda3', type: 'custom', options: ['410', '300', '340'] },
      { name: 'cash', type: 'custom', options: ['180', '120', '95'] },
      { name: 'ar', type: 'custom', options: ['420', '280', '580'] },
      { name: 'inventory', type: 'custom', options: ['380', '50', '720'] },
      { name: 'fixedAssets', type: 'custom', options: ['850', '180', '420'] },
      { name: 'totalAssets', type: 'custom', options: ['1,830', '630', '1,815'] },
      { name: 'ap', type: 'custom', options: ['210', '95', '340'] },
      { name: 'std', type: 'custom', options: ['150', '50', '180'] },
      { name: 'ltd', type: 'custom', options: ['480', '120', '520'] },
      { name: 'totalLiab', type: 'custom', options: ['840', '265', '1,040'] },
      { name: 'equity', type: 'custom', options: ['990', '365', '775'] },
      { name: 'currentRatio', type: 'custom', options: ['2.1', '3.2', '1.8'] },
      { name: 'indCurrentRatio', type: 'custom', options: ['1.8', '2.0', '1.5'] },
      { name: 'debtEquity', type: 'custom', options: ['0.85', '0.73', '1.34'] },
      { name: 'indDebtEquity', type: 'custom', options: ['1.0', '0.8', '1.2'] },
      { name: 'interestCoverage', type: 'custom', options: ['4.5', '6.2', '3.1'] },
      { name: 'indInterestCoverage', type: 'custom', options: ['4.0', '5.0', '3.5'] },
      { name: 'grossMargin', type: 'custom', options: ['35', '40', '20'] },
      { name: 'indGrossMargin', type: 'custom', options: ['32', '45', '18'] },
      { name: 'netMargin', type: 'custom', options: ['7.4', '9.0', '3.8'] },
      { name: 'indNetMargin', type: 'custom', options: ['6.5', '8.0', '4.0'] },
      { name: 'dso', type: 'custom', options: ['45', '48', '44'] },
      { name: 'indDso', type: 'custom', options: ['42', '45', '40'] },
      { name: 'invTurnover', type: 'custom', options: ['5.2', 'N/A', '4.8'] },
      { name: 'indInvTurnover', type: 'custom', options: ['6.0', 'N/A', '5.5'] },
      { name: 'creditScore', type: 'custom', options: ['72 (Good)', '68 (Fair)', '75 (Good)'] },
      { name: 'personalCredit', type: 'custom', options: ['720', '695', '740'] },
      { name: 'creditHistory', type: 'custom', options: [
        'No late payments on existing obligations. Has maintained banking relationship for 10 years.',
        'One 30-day late payment 2 years ago during cash flow squeeze. Otherwise clean.',
        'Excellent history. Previous SBA loan paid off early.'
      ]},
      { name: 'existingDebt', type: 'custom', options: [
        'Term loan balance: $320K (3 years remaining). Line of credit: $100K available of $200K limit.',
        'Small equipment loan: $80K balance. No line of credit currently.',
        'Term loan: $400K (4 years remaining). Line: $150K, currently at 60% utilization.'
      ]},
      { name: 'marketConditions', type: 'custom', options: [
        'Industry facing margin pressure from overseas competition. Company has invested in automation.',
        'Strong demand for IT services. Some concern about economic slowdown impact on SMB spending.',
        'Construction sector strong regionally. Supply chain issues have normalized.'
      ]},
      { name: 'riskFactors', type: 'custom', options: [
        'Customer concentration (35% in top 3). Age of equipment. Competitive pressure on pricing.',
        'Key employee risk (2 senior engineers). Rapid growth straining working capital. Lease expiring in 18 months.',
        'Thin margins typical of industry. Inventory management challenges. Dependence on local market.'
      ]},
    ],
  },

  skills: ['Credit Analysis', 'Financial Statement Analysis', 'Risk Assessment', 'Commercial Lending', 'Business Valuation'],
  industries: ['Finance & Banking'],

  author: 'Velric Team',
  version: 1,
  isActive: true,

  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
