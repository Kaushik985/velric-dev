// Sub-areas for each mission focus area

export const SUB_AREAS: { [key: string]: string[] } = {
  // TECHNOLOGY
  'Web Development (Frontend / Backend)': [
    'Frontend Frameworks (React.js, Next.js, Vue.js, Angular)',
    'Backend Frameworks (Node.js, Express, Django, FastAPI)',
    'API Design (REST, GraphQL)',
    'Databases (PostgreSQL, MongoDB, MySQL)',
    'Full-Stack Development (MERN, MEVN, JAMstack)',
    'Web Performance & Optimization'
  ],
  'Mobile App Development': [
    'Android Development (Kotlin, Java)',
    'iOS Development (Swift, SwiftUI)',
    'Cross-Platform (Flutter, React Native)',
    'App Architecture (MVVM, Clean Architecture)',
    'Mobile UI/UX Design',
    'App Deployment & Play Store Optimization'
  ],
  'Artificial Intelligence & Machine Learning': [
    'Supervised & Unsupervised Learning',
    'Deep Learning (CNNs, RNNs, Transformers)',
    'Natural Language Processing (NLP)',
    'Computer Vision',
    'Model Training & Evaluation',
    'Model Deployment & MLOps'
  ],
  'Data Science & Analytics': [
    'Data Cleaning & Preprocessing',
    'Exploratory Data Analysis (EDA)',
    'Statistical Analysis',
    'Data Visualization (Tableau, Power BI, Matplotlib)',
    'Predictive Analytics',
    'SQL & Big Data Tools (Spark, Hadoop)'
  ],
  'Cloud Computing & DevOps': [
    'Cloud Platforms (AWS, Azure, GCP)',
    'Containerization (Docker, Kubernetes)',
    'CI/CD Pipelines',
    'Infrastructure as Code (Terraform)',
    'Cloud Security & Cost Optimization',
    'Monitoring & Logging (Prometheus, Grafana)'
  ],
  'Cybersecurity': [
    'Network Security',
    'Application Security',
    'Ethical Hacking & Penetration Testing',
    'Security Operations (SOC)',
    'Identity & Access Management (IAM)',
    'Cyber Law & Compliance'
  ],
  'Software Architecture & System Design': [
    'Low-Level Design (LLD)',
    'High-Level Design (HLD)',
    'Microservices Architecture',
    'Scalability & Load Balancing',
    'Design Patterns',
    'Distributed Systems'
  ],
  'Blockchain & Web3': [
    'Blockchain Fundamentals',
    'Smart Contract Development (Solidity)',
    'DeFi Applications',
    'NFTs & Token Standards',
    'Web3 Frontend Integration',
    'Blockchain Security & Auditing'
  ],
  'Internet of Things (IoT)': [
    'Embedded Systems & Microcontrollers',
    'IoT Sensors & Hardware',
    'Communication Protocols (MQTT, HTTP)',
    'IoT Cloud Platforms',
    'Edge Computing',
    'IoT Security'
  ],

  // FINANCE
  'Financial Analysis & Modeling': [
    'Financial Statement Analysis',
    'Excel & Advanced Spreadsheets',
    'Valuation Models (DCF, Comparables)',
    'Forecasting & Budgeting',
    'Scenario & Sensitivity Analysis',
    'Business Performance Metrics'
  ],
  'Investment Banking': [
    'Mergers & Acquisitions (M&A)',
    'Equity & Debt Financing',
    'Pitch Deck Creation',
    'Due Diligence',
    'Deal Structuring',
    'Financial Valuation Techniques'
  ],
  'Corporate Finance': [
    'Capital Budgeting',
    'Working Capital Management',
    'Cost of Capital',
    'Corporate Valuation',
    'Financial Risk Assessment',
    'Treasury Management'
  ],
  'Risk Management': [
    'Market Risk',
    'Credit Risk',
    'Operational Risk',
    'Risk Modeling',
    'Stress Testing',
    'Enterprise Risk Management (ERM)'
  ],
  'Accounting & Auditing': [
    'Financial Accounting',
    'Management Accounting',
    'Auditing Standards',
    'Taxation Basics',
    'IFRS & GAAP',
    'Internal Controls'
  ],
  'Private Equity': [
    'Deal Sourcing & Origination',
    'Due Diligence',
    'Valuation & Financial Modeling',
    'Portfolio Operations / Value Creation',
    'Investment Strategy',
    'Exit Strategy & Execution'
  ],
  'Wealth Management': [
    'Portfolio Management',
    'Asset Allocation',
    'Investment Advisory',
    'Client Relationship Management',
    'Retirement Planning',
    'Alternative Investments'
  ],
  'Compliance & Regulatory Affairs': [
    'Financial Regulations',
    'KYC & AML',
    'Risk & Compliance Frameworks',
    'Regulatory Reporting',
    'Corporate Governance',
    'Ethics in Finance'
  ],
  'Consulting': [
    'Strategy Consulting',
    'Operations Consulting',
    'Management Consulting',
    'Technology Consulting',
    'Financial Advisory / Consulting',
    'Risk & Compliance Consulting'
  ],

  // MARKETING
  'Digital Marketing': [
    'Marketing Funnels',
    'Conversion Rate Optimization (CRO)',
    'Email Marketing',
    'Marketing Automation',
    'Analytics & Attribution',
    'Landing Page Optimization'
  ],
  'Content Marketing & Copywriting': [
    'Long-Form Content (Blogs, Guides)',
    'Short-Form Content (Ads, Social Posts)',
    'SEO Content Writing',
    'Brand Storytelling',
    'Technical & Product Copy',
    'AI-Assisted Content Creation'
  ],
  'Social Media Marketing': [
    'Platform Strategy (Instagram, LinkedIn, X)',
    'Content Calendars',
    'Community Management',
    'Paid Social Ads',
    'Influencer Collaborations',
    'Social Analytics'
  ],
  'Growth Marketing': [
    'Experimentation & A/B Testing',
    'User Acquisition Channels',
    'Retention & Engagement',
    'Viral & Referral Loops',
    'Lifecycle Marketing',
    'Data-Driven Growth'
  ],
  'Brand Management': [
    'Brand Positioning',
    'Brand Messaging',
    'Visual Identity',
    'Brand Equity Measurement',
    'Reputation Management',
    'Brand Consistency'
  ],
  'SEO & SEM': [
    'On-Page SEO',
    'Technical SEO',
    'Keyword Research',
    'Google Ads & PPC',
    'Link Building',
    'Search Analytics'
  ],
  'Performance Marketing (Ads & Funnels)': [
    'Paid Search & Display Ads',
    'Funnel Optimization',
    'Retargeting Campaigns',
    'ROAS & CAC Analysis',
    'Ad Creative Testing',
    'Marketing Attribution Models'
  ],
  'Market Research & Consumer Insights': [
    'Primary Research',
    'Survey Design',
    'User Interviews',
    'Data Interpretation',
    'Behavioral Analysis',
    'Market Segmentation'
  ],
  'Influencer & Community Marketing': [
    'Influencer Identification',
    'Campaign Management',
    'Creator Economy',
    'Community Building',
    'Brand Advocacy',
    'ROI Measurement'
  ],

  // PRODUCT MANAGEMENT
  'Product Strategy & Vision': [
    'Market Opportunity Analysis',
    'Product Positioning',
    'Competitive Analysis',
    'Long-Term Roadmaps',
    'Business Model Design',
    'OKRs & KPIs'
  ],
  'User Research & Customer Discovery': [
    'User Interviews',
    'Surveys & Feedback Loops',
    'Persona Creation',
    'Problem Validation',
    'Usability Testing',
    'Customer Journey Mapping'
  ],
  'Roadmapping & Prioritization': [
    'Feature Prioritization Frameworks',
    'Backlog Management',
    'Release Planning',
    'Trade-Off Analysis',
    'Stakeholder Alignment',
    'Roadmap Tools'
  ],
  'Agile & Scrum Methodologies': [
    'Sprint Planning',
    'Scrum Ceremonies',
    'User Stories & Epics',
    'Agile Metrics',
    'Cross-Functional Collaboration',
    'Scaled Agile (SAFe)'
  ],
  'UX/UI Collaboration': [
    'Wireframing & Prototyping',
    'Design Systems',
    'Accessibility Standards',
    'Design Review Processes',
    'Product-Design Handoffs',
    'UX Metrics'
  ],
  'Product Analytics': [
    'Event Tracking',
    'Funnel Analysis',
    'Retention Metrics',
    'Cohort Analysis',
    'A/B Testing',
    'Data-Driven Decisions'
  ],
  'Go-To-Market Strategy': [
    'Launch Planning',
    'Pricing Strategy',
    'Sales Enablement',
    'Marketing Alignment',
    'Customer Onboarding',
    'Post-Launch Analysis'
  ],
  'Stakeholder Management': [
    'Cross-Team Communication',
    'Leadership Reporting',
    'Conflict Resolution',
    'Expectation Management',
    'Vendor & Partner Coordination',
    'Executive Alignment'
  ],
  'Product Growth & Scaling': [
    'Growth Loops',
    'Platform Scaling',
    'Monetization Strategies',
    'International Expansion',
    'Performance Optimization',
    'Technical Debt Management'
  ],

  // EDUCATION
  'Teaching & Instructional Design': [
    'Lesson Planning',
    'Active Learning Methods',
    'Bloom\'s Taxonomy',
    'Classroom Management',
    'Digital Pedagogy',
    'Assessment Alignment'
  ],
  'Curriculum Development': [
    'Curriculum Frameworks',
    'Outcome-Based Education',
    'Syllabus Design',
    'Industry Alignment',
    'Content Structuring',
    'Continuous Improvement'
  ],
  'Educational Technology (EdTech)': [
    'Learning Management Systems (LMS)',
    'Online Course Platforms',
    'AI in Education',
    'Adaptive Learning',
    'Gamification',
    'EdTech Product Design'
  ],
  'Assessment & Evaluation': [
    'Formative & Summative Assessment',
    'Rubric Design',
    'Learning Analytics',
    'Exam Design',
    'Feedback Mechanisms',
    'Competency-Based Evaluation'
  ],
  'Student Engagement Strategies': [
    'Active Learning Tools',
    'Gamified Learning',
    'Peer Learning',
    'Motivation Techniques',
    'Classroom Technology',
    'Student Feedback Systems'
  ],
  'Online & Blended Learning': [
    'MOOC Design',
    'Hybrid Teaching Models',
    'Video-Based Learning',
    'Virtual Class Management',
    'Asynchronous Learning',
    'Learner Progress Tracking'
  ],
  'Academic Research': [
    'Research Methodology',
    'Literature Review',
    'Data Collection Techniques',
    'Academic Writing',
    'Publishing & Peer Review',
    'Research Ethics'
  ],
  'Training & Corporate Learning': [
    'Employee Training Programs',
    'Learning Needs Analysis',
    'Skill Gap Assessment',
    'Learning Path Design',
    'Corporate LMS',
    'Training Evaluation'
  ],
  'Mentoring & Coaching': [
    'One-on-One Mentoring',
    'Career Guidance',
    'Skill Development Coaching',
    'Feedback & Reflection',
    'Leadership Coaching',
    'Personal Development Plans'
  ],

  // ============================================
  // TECHNICAL TRACKS FOR NON-TECH INDUSTRIES
  // ============================================

  // FINANCE - TECHNICAL
  'Quantitative Development & Analysis': [
    'Statistical Modeling & Analysis',
    'Time Series Analysis',
    'Monte Carlo Simulations',
    'Derivatives Pricing Models',
    'Portfolio Optimization Algorithms',
    'Backtesting Frameworks'
  ],
  'Financial Software Engineering': [
    'Trading Platform Development',
    'Order Management Systems',
    'Market Data Processing',
    'Financial APIs & Integrations',
    'Real-time Data Streaming',
    'Transaction Processing Systems'
  ],
  'Algorithmic Trading Systems': [
    'High-Frequency Trading (HFT)',
    'Market Making Algorithms',
    'Execution Algorithms (TWAP, VWAP)',
    'Signal Generation',
    'Strategy Backtesting',
    'Latency Optimization'
  ],
  'Risk Modeling & Systems': [
    'VaR (Value at Risk) Models',
    'Credit Risk Modeling',
    'Market Risk Systems',
    'Stress Testing Platforms',
    'Regulatory Capital Calculations',
    'Risk Dashboard Development'
  ],
  'Fintech Platform Development': [
    'Payment Processing Systems',
    'Digital Banking Platforms',
    'Lending & Credit Platforms',
    'Investment & Wealth Apps',
    'Insurance Technology',
    'Financial Data Aggregation'
  ],
  'Blockchain & DeFi Engineering': [
    'Smart Contract Development',
    'DeFi Protocol Development',
    'Cryptocurrency Exchanges',
    'Wallet Development',
    'Cross-chain Solutions',
    'Tokenization Platforms'
  ],
  'Data Engineering for Finance': [
    'Financial Data Pipelines',
    'Market Data Infrastructure',
    'Data Warehousing for Finance',
    'Real-time Analytics Systems',
    'Alternative Data Processing',
    'Regulatory Reporting Systems'
  ],
  'Banking Infrastructure & Core Systems': [
    'Core Banking Systems',
    'Payment Rails & Networks',
    'Settlement & Clearing Systems',
    'Account Management Systems',
    'Fraud Detection Systems',
    'KYC/AML Systems'
  ],
  'RegTech & Compliance Automation': [
    'Regulatory Reporting Automation',
    'Compliance Monitoring Systems',
    'Trade Surveillance',
    'AML Transaction Monitoring',
    'Regulatory Change Management',
    'Audit Trail Systems'
  ],

  // MARKETING - TECHNICAL
  'Marketing Automation Engineering': [
    'Workflow Automation Systems',
    'Campaign Orchestration',
    'Lead Scoring Algorithms',
    'Email Automation Infrastructure',
    'Multi-channel Automation',
    'Marketing AI Integration'
  ],
  'AdTech & Programmatic Development': [
    'Demand-Side Platforms (DSP)',
    'Supply-Side Platforms (SSP)',
    'Real-Time Bidding Systems',
    'Ad Serving Infrastructure',
    'Audience Targeting Systems',
    'Creative Optimization'
  ],
  'Analytics & Data Engineering': [
    'Marketing Data Pipelines',
    'Customer Data Platforms (CDP)',
    'Attribution Modeling Systems',
    'Predictive Analytics Engines',
    'Customer Segmentation',
    'Marketing Mix Modeling'
  ],
  'MarTech Platform Development': [
    'Marketing Cloud Development',
    'CRM Customization & Integration',
    'Content Management Systems',
    'Digital Asset Management',
    'Marketing Resource Management',
    'Personalization Engines'
  ],
  'CRM & CDP Engineering': [
    'Salesforce Development',
    'HubSpot Customization',
    'Customer Data Unification',
    'Identity Resolution',
    'Data Quality Management',
    'Integration Architecture'
  ],
  'SEO Tools & Automation': [
    'Crawling & Indexing Tools',
    'Rank Tracking Systems',
    'Technical SEO Automation',
    'Content Optimization Tools',
    'Link Analysis Systems',
    'Site Performance Monitoring'
  ],
  'Email Systems & Deliverability': [
    'Email Infrastructure (MTAs)',
    'Deliverability Optimization',
    'Email Authentication (SPF, DKIM)',
    'Bounce & Complaint Handling',
    'Email Template Systems',
    'Send-time Optimization'
  ],
  'Attribution & Tracking Systems': [
    'Multi-touch Attribution',
    'Conversion Tracking',
    'Cross-device Tracking',
    'Privacy-compliant Tracking',
    'Server-side Tracking',
    'Data Clean Rooms'
  ],
  'A/B Testing Platform Development': [
    'Experimentation Infrastructure',
    'Feature Flagging Systems',
    'Statistical Analysis Engines',
    'Multivariate Testing',
    'Personalization Testing',
    'Results Visualization'
  ],

  // PRODUCT MANAGEMENT - TECHNICAL
  'Technical Product Management': [
    'API Product Strategy',
    'Platform Architecture Decisions',
    'Technical Roadmapping',
    'Build vs Buy Analysis',
    'Technical Debt Prioritization',
    'Engineering Collaboration'
  ],
  'Platform & Infrastructure PM': [
    'Cloud Platform Products',
    'Internal Tools & Platforms',
    'Developer Infrastructure',
    'SRE & Reliability Products',
    'Data Platform Products',
    'Security Products'
  ],
  'API & Developer Tools PM': [
    'API Design & Strategy',
    'SDK Development',
    'Developer Experience',
    'Documentation Products',
    'Developer Portals',
    'API Monetization'
  ],
  'Data & ML Product Management': [
    'ML Model Products',
    'Data Products & Pipelines',
    'AI Feature Development',
    'Analytics Products',
    'Recommendation Systems',
    'Search & Discovery'
  ],
  'Security Product Management': [
    'Identity & Access Products',
    'Security Tools & Platforms',
    'Compliance Products',
    'Threat Detection Products',
    'Privacy Products',
    'Security Automation'
  ],
  'Cloud & DevOps PM': [
    'Cloud Infrastructure Products',
    'CI/CD Platforms',
    'Container & Orchestration',
    'Monitoring & Observability',
    'Cost Optimization Tools',
    'Infrastructure Automation'
  ],
  'Mobile Platform PM': [
    'Mobile SDK Products',
    'App Performance Tools',
    'Mobile Analytics',
    'Push & Messaging',
    'Mobile Security',
    'Cross-platform Frameworks'
  ],
  'Developer Experience PM': [
    'Developer Onboarding',
    'API Usability',
    'Documentation Strategy',
    'Developer Community',
    'Support Tools',
    'Developer Analytics'
  ],
  'Systems & Architecture PM': [
    'Distributed Systems',
    'Microservices Architecture',
    'Event-driven Systems',
    'Data Architecture',
    'Integration Patterns',
    'System Modernization'
  ],

  // EDUCATION - TECHNICAL
  'EdTech Platform Development': [
    'Learning Platform Architecture',
    'Course Authoring Tools',
    'Student Portal Development',
    'Mobile Learning Apps',
    'Content Delivery Systems',
    'Payment & Subscription Systems'
  ],
  'Learning Management Systems (LMS) Engineering': [
    'LMS Core Development',
    'SCORM & xAPI Integration',
    'Progress Tracking Systems',
    'Certification Systems',
    'Gradebook Development',
    'LMS Integrations'
  ],
  'Educational Content Platforms': [
    'Video Learning Platforms',
    'Interactive Content Tools',
    'E-book & Document Systems',
    'Content Authoring',
    'Media Processing',
    'Content Distribution'
  ],
  'Assessment & Testing Systems': [
    'Online Examination Platforms',
    'Proctoring Systems',
    'Question Bank Systems',
    'Adaptive Testing',
    'Automated Grading',
    'Plagiarism Detection'
  ],
  'AI in Education / Adaptive Learning': [
    'Personalized Learning Paths',
    'Intelligent Tutoring Systems',
    'Learning Analytics & Predictions',
    'Natural Language Tutors',
    'Content Recommendation',
    'Student Performance Prediction'
  ],
  'Virtual Classroom Technology': [
    'Video Conferencing Integration',
    'Virtual Whiteboard Systems',
    'Breakout Room Management',
    'Real-time Collaboration',
    'Recording & Playback',
    'Attendance & Engagement Tracking'
  ],
  'Educational Games & Simulations': [
    'Gamification Systems',
    'Educational Game Development',
    'Simulation Engines',
    'Virtual Labs',
    'AR/VR Learning',
    'Game-based Assessment'
  ],
  'Learning Analytics Systems': [
    'Learner Data Collection',
    'Dashboard Development',
    'Predictive Analytics',
    'Intervention Systems',
    'Reporting & Insights',
    'Data Visualization'
  ],
  'Accessibility Technology in Education': [
    'Screen Reader Compatibility',
    'Captioning Systems',
    'Text-to-Speech',
    'Alternative Input Methods',
    'WCAG Compliance',
    'Assistive Technology Integration'
  ],

  // TECHNOLOGY - NON-TECHNICAL
  'Technical Writing & Documentation': [
    'API Documentation',
    'User Guides & Manuals',
    'Knowledge Base Management',
    'Release Notes & Changelogs',
    'Technical Blog Writing',
    'Documentation Tools & Systems'
  ],
  'Developer Relations & Advocacy': [
    'Developer Community Building',
    'Technical Evangelism',
    'Developer Events & Conferences',
    'Sample Code & Tutorials',
    'Developer Feedback Programs',
    'Open Source Advocacy'
  ],
  'Technical Recruiting': [
    'Engineering Role Sourcing',
    'Technical Interview Design',
    'Candidate Assessment',
    'Employer Branding for Tech',
    'Recruiting Pipeline Management',
    'Offer Negotiation'
  ],
  'IT Project Management': [
    'Software Project Planning',
    'Resource Allocation',
    'Risk Management',
    'Stakeholder Communication',
    'Vendor Management',
    'Budget & Timeline Tracking'
  ],
  'Tech Sales & Pre-Sales Engineering': [
    'Technical Demonstrations',
    'Solution Architecture',
    'RFP/RFI Responses',
    'Proof of Concept',
    'Technical Objection Handling',
    'Customer Success Handoff'
  ],
  'Technical Support & Success': [
    'Escalation Management',
    'Technical Troubleshooting',
    'Customer Onboarding',
    'Product Training',
    'Success Metrics & Health Scores',
    'Renewal & Expansion'
  ],
  'Quality Assurance Management': [
    'Test Strategy & Planning',
    'QA Team Leadership',
    'Test Process Improvement',
    'Quality Metrics & Reporting',
    'Release Management',
    'Automation Strategy'
  ],
  'Scrum Master / Agile Coach': [
    'Scrum Facilitation',
    'Agile Transformation',
    'Team Coaching',
    'Process Improvement',
    'Impediment Removal',
    'Agile Metrics & Reporting'
  ],
  'IT Operations Management': [
    'Infrastructure Planning',
    'Incident Management',
    'Change Management',
    'Capacity Planning',
    'Service Level Management',
    'IT Governance'
  ],

  // ============================================
  // HEALTHCARE - NON-TECHNICAL
  // ============================================

  'Healthcare Operations': [
    'Patient Flow Optimization',
    'Appointment Scheduling Logic',
    'Resource Allocation (Beds, Staff)',
    'Cost Reduction Strategy',
    'Revenue Cycle Operations',
    'Capacity Planning'
  ],
  'Health Data & Analytics': [
    'KPI Dashboard Design',
    'Clinical Data Interpretation (Aggregated, Anonymized)',
    'Risk Modeling',
    'Predictive Resource Forecasting',
    'Population Health Analytics',
    'Quality Metrics Reporting'
  ],
  'Medical Research (Non-clinical)': [
    'Study Design Structure',
    'Research Proposal Drafting',
    'Statistical Interpretation',
    'Literature Comparison',
    'IRB & Ethics Compliance',
    'Grant Writing & Funding'
  ],
  'Healthcare Compliance & Policy': [
    'HIPAA Risk Mapping',
    'Process Audit',
    'Documentation Compliance',
    'Regulatory Workflow Review',
    'Accreditation Preparation',
    'Policy Development'
  ],
  'HealthTech Product & Implementation': [
    'EHR Feature Prioritization',
    'AI Workflow Integration',
    'Telehealth Process Mapping',
    'Product Requirement Drafting',
    'Clinical Workflow Design',
    'User Adoption Strategy'
  ],
  'Medical Sales & Partnerships': [
    'Device Market Entry Strategy',
    'Hospital Partnership Modeling',
    'B2B Pitch Structuring',
    'Procurement Analysis',
    'Value Proposition Development',
    'Contract Negotiation'
  ],

  // ============================================
  // HEALTHCARE - TECHNICAL
  // ============================================

  'EHR/EMR Systems Development': [
    'Clinical Data Modeling',
    'Order Entry Systems',
    'Patient Record Management',
    'Clinical Documentation',
    'Lab & Results Integration',
    'Medication Management Systems'
  ],
  'Healthcare Data Engineering': [
    'Clinical Data Pipelines',
    'Data Warehouse for Healthcare',
    'Real-time Health Data Processing',
    'Data Quality & Governance',
    'Analytics Infrastructure',
    'Regulatory Reporting Systems'
  ],
  'Clinical Decision Support Systems': [
    'Diagnostic Algorithms',
    'Treatment Recommendation Engines',
    'Drug Interaction Alerts',
    'Evidence-Based Guidelines Integration',
    'Risk Stratification Models',
    'Clinical Pathways Automation'
  ],
  'Telehealth Platform Development': [
    'Video Consultation Systems',
    'Remote Patient Monitoring',
    'Virtual Care Workflows',
    'Appointment & Scheduling Integration',
    'Patient Portal Development',
    'Mobile Health Applications'
  ],
  'Medical Device Software': [
    'Embedded Systems for Medical Devices',
    'FDA Software Compliance (SaMD)',
    'Device Data Integration',
    'Wearable Health Technology',
    'IoMT (Internet of Medical Things)',
    'Device Interoperability'
  ],
  'Healthcare AI & ML Applications': [
    'Predictive Analytics for Patient Outcomes',
    'Natural Language Processing for Clinical Notes',
    'Medical Image Analysis',
    'Readmission Risk Prediction',
    'Resource Demand Forecasting',
    'Drug Discovery Support'
  ],
  'Health Information Exchange (HIE)': [
    'HL7 & FHIR Standards',
    'Cross-Organization Data Sharing',
    'Patient Consent Management',
    'Data Standardization',
    'Integration Architecture',
    'Privacy-Preserving Data Exchange'
  ],
  'Healthcare API & Interoperability': [
    'FHIR API Development',
    'Third-Party EHR Integration',
    'Health Data Aggregation',
    'API Security & Authentication',
    'Middleware Development',
    'Standards Compliance (HL7, CDA)'
  ],
  'Medical Imaging Systems': [
    'DICOM & PACS Development',
    'Image Processing & Analysis',
    '3D Visualization',
    'Radiology Workflow Integration',
    'Cloud-Based Imaging Solutions',
    'AI-Assisted Imaging'
  ]
};

export function getSubAreas(missionFocus: string[]): { [key: string]: string[] } {
  const result: { [key: string]: string[] } = {};
  
  for (const focus of missionFocus) {
    if (SUB_AREAS[focus]) {
      result[focus] = SUB_AREAS[focus];
    }
  }
  
  return result;
}
