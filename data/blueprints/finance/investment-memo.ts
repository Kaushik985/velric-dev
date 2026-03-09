import { Blueprint } from '@/types/blueprint';

export const investmentMemo: Blueprint = {
  id: 'bp_finance_invest_memo_001',
  name: 'Investment Recommendation Memo',
  slug: 'investment-memo',
  description: 'Write a professional investment recommendation memo analyzing a company and providing a buy/hold/sell recommendation.',

  category: 'finance',
  subcategory: 'investment-analysis',
  language: 'english',
  framework: undefined,
  difficulty: 'intermediate',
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
      prompt: `## Investment Analysis Assignment

You are a {{yourRole}} at {{firmName}}, {{firmDescription}}. Your portfolio manager has asked you to prepare an investment recommendation memo for the firm's clients.

---

## Company Overview

**Company:** {{companyName}}
**Ticker:** {{ticker}}
**Sector:** {{sector}}
**Current Price:** \${{currentPrice}}
**52-Week Range:** \${{low52}} - \${{high52}}
**Market Cap:** \${{marketCap}}

---

## Recent Financial Data

### Key Metrics (TTM)
| Metric | Value | Industry Avg |
|--------|-------|--------------|
| Revenue | \${{revenue}} | - |
| Revenue Growth (YoY) | {{revenueGrowth}}% | {{indRevenueGrowth}}% |
| Gross Margin | {{grossMargin}}% | {{indGrossMargin}}% |
| Operating Margin | {{opMargin}}% | {{indOpMargin}}% |
| Net Profit Margin | {{netMargin}}% | {{indNetMargin}}% |
| ROE | {{roe}}% | {{indRoe}}% |
| Debt/Equity | {{debtEquity}} | {{indDebtEquity}} |

### Valuation Metrics
| Metric | Value | Industry Avg |
|--------|-------|--------------|
| P/E Ratio | {{pe}} | {{indPe}} |
| Forward P/E | {{forwardPe}} | {{indForwardPe}} |
| P/S Ratio | {{ps}} | {{indPs}} |
| PEG Ratio | {{peg}} | {{indPeg}} |
| EV/EBITDA | {{evEbitda}} | {{indEvEbitda}} |

---

## Recent Developments

{{recentNews}}

---

## Analyst Consensus
- Buy ratings: {{buyRatings}}
- Hold ratings: {{holdRatings}}
- Sell ratings: {{sellRatings}}
- Average price target: \${{priceTarget}}

---

## Your Task

Write a professional investment recommendation memo that includes:

1. **Executive Summary** - Clear buy/hold/sell recommendation with target price
2. **Investment Thesis** - 3-5 key reasons supporting your recommendation
3. **Financial Analysis** - Interpretation of key metrics and valuation
4. **Risk Factors** - At least 3 material risks to consider
5. **Conclusion** - Summarize recommendation with suggested position sizing (% of portfolio)

Your memo should demonstrate:
- Sound investment reasoning
- Understanding of valuation principles
- Awareness of both opportunities and risks
- Professional financial writing style
`,
      wordCountMin: 400,
      wordCountMax: 800,
      responseType: 'memo',
    },
    gradingRubric: {
      criteria: [
        {
          name: 'Investment Thesis Quality',
          weight: 0.30,
          description: 'Clarity and logic of the investment recommendation',
          rubricLevels: {
            excellent: 'Compelling, well-reasoned thesis with clear catalysts and sound logic',
            good: 'Solid thesis with reasonable supporting arguments',
            satisfactory: 'Basic recommendation present but lacks depth or conviction',
            needsImprovement: 'Weak or contradictory thesis that doesn\'t logically support the recommendation',
          },
        },
        {
          name: 'Financial Analysis',
          weight: 0.25,
          description: 'Proper use and interpretation of financial metrics',
          rubricLevels: {
            excellent: 'Sophisticated analysis with proper use of valuation metrics and industry context',
            good: 'Good interpretation of key metrics with reasonable conclusions',
            satisfactory: 'References metrics but interpretation is basic or incomplete',
            needsImprovement: 'Misinterprets financial data or ignores key metrics',
          },
        },
        {
          name: 'Risk Assessment',
          weight: 0.20,
          description: 'Identification and analysis of material risks',
          rubricLevels: {
            excellent: 'Comprehensive risk analysis with thoughtful discussion of probability and impact',
            good: 'Identifies key risks with reasonable analysis',
            satisfactory: 'Lists risks but lacks depth in analysis',
            needsImprovement: 'Ignores obvious risks or provides superficial treatment',
          },
        },
        {
          name: 'Professional Communication',
          weight: 0.25,
          description: 'Quality of writing and professional presentation',
          rubricLevels: {
            excellent: 'Polished, professional memo that would be client-ready',
            good: 'Clear, professional writing with good organization',
            satisfactory: 'Understandable but could be more polished',
            needsImprovement: 'Unprofessional tone or unclear communication',
          },
        },
      ],
    },
  },

  storyTemplate: {
    titleTemplate: '{{companyName}} Investment Analysis',
    descriptionTemplate: 'Prepare an investment recommendation memo for {{companyName}} ({{ticker}}).',
    contextTemplate: 'You are a {{yourRole}} at {{firmName}} preparing a client investment memo.',
    variables: [
      { name: 'firmName', type: 'company', options: ['Capital Partners Advisory', 'Meridian Wealth Management', 'Crestview Asset Management'] },
      { name: 'firmDescription', type: 'custom', options: ['a boutique investment advisory firm', 'a registered investment advisor', 'an institutional asset manager'] },
      { name: 'yourRole', type: 'custom', options: ['Junior Analyst', 'Research Associate', 'Investment Analyst'] },
      { name: 'companyName', type: 'company', options: ['CloudTech Solutions', 'MediDevice Corp', 'GreenEnergy Holdings'] },
      { name: 'ticker', type: 'custom', options: ['CTEC', 'MDVC', 'GRNE'] },
      { name: 'sector', type: 'custom', options: ['Technology - Software', 'Healthcare - Medical Devices', 'Energy - Renewable'] },
      { name: 'currentPrice', type: 'custom', options: ['87.50', '142.25', '34.80'] },
      { name: 'low52', type: 'custom', options: ['62.10', '98.50', '22.15'] },
      { name: 'high52', type: 'custom', options: ['105.80', '168.40', '45.20'] },
      { name: 'marketCap', type: 'custom', options: ['12.4B', '8.7B', '4.2B'] },
      { name: 'revenue', type: 'custom', options: ['2.8B', '1.9B', '890M'] },
      { name: 'revenueGrowth', type: 'custom', options: ['24', '18', '32'] },
      { name: 'indRevenueGrowth', type: 'custom', options: ['15', '12', '25'] },
      { name: 'grossMargin', type: 'custom', options: ['72', '58', '42'] },
      { name: 'indGrossMargin', type: 'custom', options: ['65', '55', '38'] },
      { name: 'opMargin', type: 'custom', options: ['18', '22', '8'] },
      { name: 'indOpMargin', type: 'custom', options: ['15', '18', '6'] },
      { name: 'netMargin', type: 'custom', options: ['12', '16', '4'] },
      { name: 'indNetMargin', type: 'custom', options: ['10', '14', '3'] },
      { name: 'roe', type: 'custom', options: ['18', '22', '8'] },
      { name: 'indRoe', type: 'custom', options: ['15', '18', '6'] },
      { name: 'debtEquity', type: 'custom', options: ['0.45', '0.62', '1.20'] },
      { name: 'indDebtEquity', type: 'custom', options: ['0.50', '0.70', '0.90'] },
      { name: 'pe', type: 'custom', options: ['32.5', '28.4', '45.2'] },
      { name: 'indPe', type: 'custom', options: ['28.0', '25.0', '35.0'] },
      { name: 'forwardPe', type: 'custom', options: ['26.8', '24.2', '32.1'] },
      { name: 'indForwardPe', type: 'custom', options: ['24.0', '22.0', '28.0'] },
      { name: 'ps', type: 'custom', options: ['4.4', '4.6', '4.7'] },
      { name: 'indPs', type: 'custom', options: ['4.0', '4.2', '3.8'] },
      { name: 'peg', type: 'custom', options: ['1.35', '1.58', '1.41'] },
      { name: 'indPeg', type: 'custom', options: ['1.50', '1.80', '1.40'] },
      { name: 'evEbitda', type: 'custom', options: ['18.2', '15.8', '22.4'] },
      { name: 'indEvEbitda', type: 'custom', options: ['16.0', '14.0', '18.0'] },
      { name: 'recentNews', type: 'custom', options: [
        '- Q3 earnings beat expectations by 8%\n- Announced strategic partnership with major enterprise client\n- CEO stated guidance for 20%+ growth in coming year\n- Insider buying observed in past 3 months',
        '- Received FDA approval for new product line\n- Signed exclusive distribution agreement in Europe\n- R&D pipeline shows 3 products in late-stage trials\n- Recent patent lawsuit dismissed in company\'s favor',
        '- Won $500M government contract for solar installations\n- Completed acquisition of battery storage startup\n- New manufacturing facility to come online next quarter\n- Rising input costs mentioned as near-term headwind'
      ]},
      { name: 'buyRatings', type: 'custom', options: ['12', '8', '15'] },
      { name: 'holdRatings', type: 'custom', options: ['6', '10', '5'] },
      { name: 'sellRatings', type: 'custom', options: ['2', '3', '2'] },
      { name: 'priceTarget', type: 'custom', options: ['105.00', '160.00', '42.00'] },
    ],
  },

  skills: ['Investment Analysis', 'Financial Valuation', 'Risk Assessment', 'Financial Writing', 'Equity Research'],
  industries: ['Finance & Banking'],

  author: 'Velric Team',
  version: 1,
  isActive: true,

  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
