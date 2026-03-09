// data/surveyConstants.ts
// Centralized constants for survey form and application form
// These are the same options used in both candidate surveys and recruiter applications

export const REGIONS = [
  "North America",
  "Latin America",
  "Europe",
  "Middle East",
  "Africa",
  "South Asia",
  "East Asia",
  "Southeast Asia",
  "Oceania",
  "Remote only",
];

export const INDUSTRIES = [
  'Technology',
  'Finance',
  'Marketing',
  'Product Management',
  'Education',
  'Healthcare'
];

export const EDUCATION_LEVELS = [
  'High School',
  'Some College',
  'Bachelors Degree',
  'Masters Degree',
  'PhD',
  'Self-Taught',
  'Other'
];

export const VALID_STRENGTHS = [
  // Technology
  'Problem Solving & Logical Thinking',
  'Coding & Debugging Skills',
  'System Design Thinking',
  'Technical Communication',
  'Learning New Technologies Quickly',
  'Attention to Detail',
  'Team Collaboration',
  'Algorithmic Thinking',
  'Performance Optimization',
  // Finance
  'Analytical & Quantitative Thinking',
  'Financial Literacy',
  'Risk Assessment Skills',
  'Decision Making Under Uncertainty',
  'Attention to Accuracy',
  'Data Interpretation',
  'Ethical Judgment',
  'Strategic Thinking',
  'Client Communication',
  // Marketing
  'Storytelling & Creativity',
  'Data-Driven Decision Making',
  'Persuasive Communication',
  'Consumer Psychology Understanding',
  'Campaign Planning',
  'A/B Testing & Optimization',
  'Trend Analysis',
  'Brand Thinking',
  'Collaboration & Cross-Team Work',
  // Product Management
  'Leadership & Ownership',
  'Strategic Thinking',
  'User-Centric Mindset',
  'Decision Making',
  'Communication & Alignment',
  'Problem Framing',
  'Data Interpretation',
  'Cross-Functional Collaboration',
  'Prioritization Skills',
  // Education
  'Communication & Explanation Skills',
  'Empathy & Patience',
  'Subject Matter Expertise',
  'Lesson Planning',
  'Adaptability',
  'Mentoring Ability',
  'Critical Thinking',
  'Classroom / Group Management',
  'Continuous Learning Mindset',
  // Healthcare
  'Patient-Centered Thinking',
  'Clinical Data Interpretation',
  'Healthcare Compliance Knowledge',
  'Process Optimization',
  'Cross-Functional Collaboration',
  'Research & Evidence-Based Approach',
  'Risk Assessment & Mitigation',
  'Healthcare Technology Adoption',
  'Stakeholder Communication'
];

export const VALID_LEARNING_PREFERENCES = ['trial-error', 'reading', 'both'];

export const SPONSORSHIP_OPTIONS = [
  { value: "yes", label: "Yes – specify regions" },
  { value: "no", label: "No" },
  { value: "only_remote", label: "Only remote" },
  { value: "depends", label: "Depends" },
];

export const RELOCATION_OPTIONS = [
  { value: "anywhere", label: "Anywhere" },
  { value: "only_some", label: "Only some regions" },
  { value: "no", label: "No" },
  { value: "depends", label: "Depends" },
];

export const REMOTE_WORK_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "depends", label: "Depends" },
];

export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => {
  const hour12 = i === 0 ? 12 : i > 12 ? i - 12 : i;
  const period = i < 12 ? "AM" : "PM";
  return `${hour12}:00 ${period}`;
});

export const EMPLOYMENT_TYPES = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Temporary'
];

export const EXPERIENCE_LEVELS = [
  'Entry-level',
  'Mid-level',
  'Senior',
  'Executive'
];

export const APPLICATION_STATUSES = [
  'draft',
  'active',
  'closed',
  'archived'
];

// Programming languages for technical users
export const PROGRAMMING_LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'C#',
  'C',
  'Go',
  'Rust',
  'Ruby',
  'PHP',
  'Swift',
  'Kotlin',
  'Scala',
  'R',
  'MATLAB',
  'SQL',
  'Dart',
  'Elixir',
  'Haskell',
  'Lua',
  'Perl',
  'Shell/Bash',
  'Solidity',
  'Assembly'
];

// Type-aware mission focus options per industry
export const MISSION_FOCUS_OPTIONS: { [industry: string]: { technical: string[]; 'non-technical': string[] } } = {
  'Technology': {
    'technical': [
      'Web Development (Frontend / Backend)',
      'Mobile App Development',
      'Artificial Intelligence & Machine Learning',
      'Data Science & Analytics',
      'Cloud Computing & DevOps',
      'Cybersecurity',
      'Software Architecture & System Design',
      'Blockchain & Web3',
      'Internet of Things (IoT)'
    ],
    'non-technical': [
      'Technical Writing & Documentation',
      'Developer Relations & Advocacy',
      'Technical Recruiting',
      'IT Project Management',
      'Tech Sales & Pre-Sales Engineering',
      'Technical Support & Success',
      'Quality Assurance Management',
      'Scrum Master / Agile Coach',
      'IT Operations Management'
    ]
  },
  'Finance': {
    'technical': [
      'Quantitative Development & Analysis',
      'Financial Software Engineering',
      'Algorithmic Trading Systems',
      'Risk Modeling & Systems',
      'Fintech Platform Development',
      'Blockchain & DeFi Engineering',
      'Data Engineering for Finance',
      'Banking Infrastructure & Core Systems',
      'RegTech & Compliance Automation'
    ],
    'non-technical': [
      'Financial Analysis & Modeling',
      'Investment Banking',
      'Corporate Finance',
      'Risk Management',
      'Accounting & Auditing',
      'Private Equity',
      'Wealth Management',
      'Compliance & Regulatory Affairs',
      'Consulting'
    ]
  },
  'Marketing': {
    'technical': [
      'Marketing Automation Engineering',
      'AdTech & Programmatic Development',
      'Analytics & Data Engineering',
      'MarTech Platform Development',
      'CRM & CDP Engineering',
      'SEO Tools & Automation',
      'Email Systems & Deliverability',
      'Attribution & Tracking Systems',
      'A/B Testing Platform Development'
    ],
    'non-technical': [
      'Digital Marketing',
      'Content Marketing & Copywriting',
      'Social Media Marketing',
      'Growth Marketing',
      'Brand Management',
      'SEO & SEM',
      'Performance Marketing (Ads & Funnels)',
      'Market Research & Consumer Insights',
      'Influencer & Community Marketing'
    ]
  },
  'Product Management': {
    'technical': [
      'Technical Product Management',
      'Platform & Infrastructure PM',
      'API & Developer Tools PM',
      'Data & ML Product Management',
      'Security Product Management',
      'Cloud & DevOps PM',
      'Mobile Platform PM',
      'Developer Experience PM',
      'Systems & Architecture PM'
    ],
    'non-technical': [
      'Product Strategy & Vision',
      'User Research & Customer Discovery',
      'Roadmapping & Prioritization',
      'Agile & Scrum Methodologies',
      'UX/UI Collaboration',
      'Product Analytics',
      'Go-To-Market Strategy',
      'Stakeholder Management',
      'Product Growth & Scaling'
    ]
  },
  'Education': {
    'technical': [
      'EdTech Platform Development',
      'Learning Management Systems (LMS) Engineering',
      'Educational Content Platforms',
      'Assessment & Testing Systems',
      'AI in Education / Adaptive Learning',
      'Virtual Classroom Technology',
      'Educational Games & Simulations',
      'Learning Analytics Systems',
      'Accessibility Technology in Education'
    ],
    'non-technical': [
      'Teaching & Instructional Design',
      'Curriculum Development',
      'Educational Technology (EdTech)',
      'Assessment & Evaluation',
      'Student Engagement Strategies',
      'Online & Blended Learning',
      'Academic Research',
      'Training & Corporate Learning',
      'Mentoring & Coaching'
    ]
  },
  'Healthcare': {
    'technical': [
      'EHR/EMR Systems Development',
      'Healthcare Data Engineering',
      'Clinical Decision Support Systems',
      'Telehealth Platform Development',
      'Medical Device Software',
      'Healthcare AI & ML Applications',
      'Health Information Exchange (HIE)',
      'Healthcare API & Interoperability',
      'Medical Imaging Systems'
    ],
    'non-technical': [
      'Healthcare Operations',
      'Health Data & Analytics',
      'Medical Research (Non-clinical)',
      'Healthcare Compliance & Policy',
      'HealthTech Product & Implementation',
      'Medical Sales & Partnerships'
    ]
  }
};

// Type-aware strength areas per industry
export const STRENGTH_AREAS_BY_TYPE: { [industry: string]: { technical: Array<{ name: string; description: string; color: string }>; 'non-technical': Array<{ name: string; description: string; color: string }> } } = {
  'Technology': {
    'technical': [
      { name: 'Problem Solving & Logical Thinking', description: 'Breaking down complex problems, logical reasoning, debugging', color: '#60A5FA' },
      { name: 'Coding & Debugging Skills', description: 'Writing clean code, fixing bugs, optimization', color: '#3B82F6' },
      { name: 'System Design Thinking', description: 'Architecting scalable systems, designing solutions', color: '#1E40AF' },
      { name: 'Technical Communication', description: 'Explaining complex concepts, documentation', color: '#FBBF24' },
      { name: 'Learning New Technologies Quickly', description: 'Adapting to new tools, frameworks, and languages', color: '#34D399' },
      { name: 'Attention to Detail', description: 'Code quality, testing, edge cases', color: '#F87171' },
      { name: 'Team Collaboration', description: 'Code reviews, pair programming, knowledge sharing', color: '#10B981' },
      { name: 'Algorithmic Thinking', description: 'Algorithm design, data structures, complexity analysis', color: '#8B5CF6' },
      { name: 'Performance Optimization', description: 'Improving speed, efficiency, resource management', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Technical Communication', description: 'Explaining complex concepts to non-technical audiences', color: '#60A5FA' },
      { name: 'Stakeholder Management', description: 'Managing relationships with technical and business teams', color: '#3B82F6' },
      { name: 'Project Coordination', description: 'Organizing timelines, resources, and deliverables', color: '#1E40AF' },
      { name: 'Process Improvement', description: 'Streamlining workflows and operations', color: '#FBBF24' },
      { name: 'Documentation & Writing', description: 'Creating clear technical documentation', color: '#34D399' },
      { name: 'Problem Framing', description: 'Understanding and articulating technical challenges', color: '#F87171' },
      { name: 'Cross-Team Collaboration', description: 'Working across engineering, product, and business', color: '#10B981' },
      { name: 'Client Relationship Management', description: 'Building trust with technical clients', color: '#8B5CF6' },
      { name: 'Training & Mentoring', description: 'Helping others learn technical concepts', color: '#EC4899' }
    ]
  },
  'Finance': {
    'technical': [
      { name: 'Quantitative & Mathematical Modeling', description: 'Statistical models, mathematical finance, algorithms', color: '#60A5FA' },
      { name: 'Programming & Software Development', description: 'Writing financial software, trading systems', color: '#3B82F6' },
      { name: 'Data Engineering & Pipelines', description: 'Building data infrastructure for financial data', color: '#1E40AF' },
      { name: 'System Design for Finance', description: 'Architecting trading systems, risk platforms', color: '#FBBF24' },
      { name: 'Performance Optimization', description: 'Low-latency systems, high-frequency optimization', color: '#34D399' },
      { name: 'Risk Modeling Systems', description: 'Building quantitative risk assessment tools', color: '#F87171' },
      { name: 'Financial Data Analysis', description: 'Analyzing market data, time series, patterns', color: '#10B981' },
      { name: 'Algorithm Development', description: 'Creating trading algorithms, pricing models', color: '#8B5CF6' },
      { name: 'Security & Compliance Engineering', description: 'Building secure, compliant financial systems', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Analytical & Quantitative Thinking', description: 'Math skills, statistical analysis, modeling', color: '#60A5FA' },
      { name: 'Financial Literacy', description: 'Understanding markets, products, financial principles', color: '#3B82F6' },
      { name: 'Risk Assessment Skills', description: 'Identifying, evaluating, and managing risks', color: '#1E40AF' },
      { name: 'Decision Making Under Uncertainty', description: 'Making sound decisions with incomplete information', color: '#FBBF24' },
      { name: 'Attention to Accuracy', description: 'Detail-oriented, precision in calculations and reporting', color: '#F87171' },
      { name: 'Data Interpretation', description: 'Analyzing trends, forecasting, insights from data', color: '#34D399' },
      { name: 'Ethical Judgment', description: 'Compliance awareness, ethical decision-making', color: '#10B981' },
      { name: 'Strategic Thinking', description: 'Long-term planning, business strategy alignment', color: '#8B5CF6' },
      { name: 'Client Communication', description: 'Presenting findings, stakeholder management', color: '#EC4899' }
    ]
  },
  'Marketing': {
    'technical': [
      { name: 'Marketing Systems Architecture', description: 'Designing scalable MarTech stacks', color: '#60A5FA' },
      { name: 'Data Engineering & Analytics', description: 'Building data pipelines for marketing insights', color: '#3B82F6' },
      { name: 'API & Integration Development', description: 'Connecting marketing tools and platforms', color: '#1E40AF' },
      { name: 'Automation & Workflow Engineering', description: 'Building automated marketing systems', color: '#FBBF24' },
      { name: 'Tracking & Attribution Systems', description: 'Implementing conversion tracking, attribution', color: '#34D399' },
      { name: 'A/B Testing Infrastructure', description: 'Building experimentation platforms', color: '#F87171' },
      { name: 'Performance Optimization', description: 'Optimizing ad delivery, page speed, conversion', color: '#10B981' },
      { name: 'SQL & Data Analysis', description: 'Querying and analyzing marketing data', color: '#8B5CF6' },
      { name: 'Programming for Marketing', description: 'Scripts, tools, and automation code', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Storytelling & Creativity', description: 'Compelling narratives, creative messaging, ideation', color: '#EC4899' },
      { name: 'Data-Driven Decision Making', description: 'Analytics, metrics, ROI optimization', color: '#60A5FA' },
      { name: 'Persuasive Communication', description: 'Influence, copywriting, presentations', color: '#FBBF24' },
      { name: 'Consumer Psychology Understanding', description: 'Customer behavior, motivations, preferences', color: '#34D399' },
      { name: 'Campaign Planning', description: 'Strategy development, execution, timing', color: '#3B82F6' },
      { name: 'A/B Testing & Optimization', description: 'Testing methodologies, continuous improvement', color: '#F87171' },
      { name: 'Trend Analysis', description: 'Identifying opportunities, market trends, forecasting', color: '#1E40AF' },
      { name: 'Brand Thinking', description: 'Brand positioning, identity, consistency', color: '#10B981' },
      { name: 'Collaboration & Cross-Team Work', description: 'Working with sales, product, design teams', color: '#8B5CF6' }
    ]
  },
  'Product Management': {
    'technical': [
      { name: 'Technical Architecture Understanding', description: 'Understanding system design, APIs, infrastructure', color: '#60A5FA' },
      { name: 'Data & Analytics Skills', description: 'SQL, data analysis, metrics definition', color: '#3B82F6' },
      { name: 'API & Platform Thinking', description: 'Designing developer-facing products', color: '#1E40AF' },
      { name: 'Engineering Collaboration', description: 'Working effectively with engineering teams', color: '#FBBF24' },
      { name: 'Technical Trade-off Analysis', description: 'Understanding build vs buy, tech debt', color: '#34D399' },
      { name: 'Security & Compliance Awareness', description: 'Understanding security requirements', color: '#F87171' },
      { name: 'Performance & Scalability Thinking', description: 'Planning for scale and performance', color: '#10B981' },
      { name: 'Developer Experience Focus', description: 'Building products developers love', color: '#8B5CF6' },
      { name: 'Technical Communication', description: 'Translating between technical and business', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Leadership & Ownership', description: 'Taking initiative, driving decisions, accountability', color: '#EC4899' },
      { name: 'Strategic Thinking', description: 'Vision, roadmapping, long-term planning', color: '#8B5CF6' },
      { name: 'User-Centric Mindset', description: 'Empathy, user research, customer focus', color: '#34D399' },
      { name: 'Decision Making', description: 'Balancing trade-offs, prioritization', color: '#60A5FA' },
      { name: 'Communication & Alignment', description: 'Stakeholder management, clarity, buy-in', color: '#FBBF24' },
      { name: 'Problem Framing', description: 'Defining problems correctly, asking right questions', color: '#3B82F6' },
      { name: 'Data Interpretation', description: 'Metrics, analytics, insights', color: '#F87171' },
      { name: 'Cross-Functional Collaboration', description: 'Working with engineering, design, marketing', color: '#10B981' },
      { name: 'Prioritization Skills', description: 'Resource allocation, impact assessment', color: '#1E40AF' }
    ]
  },
  'Education': {
    'technical': [
      { name: 'Educational Software Development', description: 'Building learning platforms and tools', color: '#60A5FA' },
      { name: 'Learning System Architecture', description: 'Designing scalable educational systems', color: '#3B82F6' },
      { name: 'Data & Learning Analytics', description: 'Tracking and analyzing learner progress', color: '#1E40AF' },
      { name: 'Accessibility Engineering', description: 'Building inclusive educational technology', color: '#FBBF24' },
      { name: 'Content Delivery Systems', description: 'Video, interactive content, streaming', color: '#34D399' },
      { name: 'Assessment Technology', description: 'Building testing and evaluation systems', color: '#F87171' },
      { name: 'AI & Adaptive Learning', description: 'Personalized learning algorithms', color: '#10B981' },
      { name: 'Integration & APIs', description: 'Connecting educational tools and platforms', color: '#8B5CF6' },
      { name: 'UX for Learning', description: 'Designing intuitive learning experiences', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Communication & Explanation Skills', description: 'Clear explanations, adapting to audiences', color: '#FBBF24' },
      { name: 'Empathy & Patience', description: 'Understanding learner needs, supportive', color: '#34D399' },
      { name: 'Subject Matter Expertise', description: 'Deep knowledge, mastery of content', color: '#60A5FA' },
      { name: 'Lesson Planning', description: 'Curriculum design, content organization', color: '#3B82F6' },
      { name: 'Adaptability', description: 'Flexible teaching, meeting diverse needs', color: '#8B5CF6' },
      { name: 'Mentoring Ability', description: 'Guidance, coaching, career development', color: '#EC4899' },
      { name: 'Critical Thinking', description: 'Higher-order thinking, questioning, analysis', color: '#1E40AF' },
      { name: 'Classroom / Group Management', description: 'Organization, engagement, discipline', color: '#F87171' },
      { name: 'Continuous Learning Mindset', description: 'Professional development, staying updated', color: '#10B981' }
    ]
  },
  'Healthcare': {
    'technical': [
      { name: 'Healthcare Software Development', description: 'Building EHR/EMR and clinical systems', color: '#60A5FA' },
      { name: 'Health Data Engineering', description: 'Building pipelines for clinical and operational data', color: '#3B82F6' },
      { name: 'Clinical Systems Architecture', description: 'Designing scalable healthcare platforms', color: '#1E40AF' },
      { name: 'Healthcare Interoperability', description: 'HL7, FHIR, and health information exchange', color: '#FBBF24' },
      { name: 'Medical Device Software', description: 'Embedded systems and device integration', color: '#34D399' },
      { name: 'Healthcare AI & ML', description: 'Predictive models for clinical decision support', color: '#F87171' },
      { name: 'Telehealth Technology', description: 'Virtual care platforms and remote monitoring', color: '#10B981' },
      { name: 'Healthcare Security & Compliance', description: 'HIPAA-compliant system development', color: '#8B5CF6' },
      { name: 'Medical Imaging Systems', description: 'DICOM, PACS, and imaging analysis', color: '#EC4899' }
    ],
    'non-technical': [
      { name: 'Patient-Centered Thinking', description: 'Prioritizing patient outcomes and experience', color: '#60A5FA' },
      { name: 'Clinical Data Interpretation', description: 'Understanding and analyzing health data', color: '#3B82F6' },
      { name: 'Healthcare Compliance Knowledge', description: 'HIPAA, regulatory frameworks, audit processes', color: '#1E40AF' },
      { name: 'Process Optimization', description: 'Improving operational efficiency and workflows', color: '#FBBF24' },
      { name: 'Cross-Functional Collaboration', description: 'Working with clinical, IT, and business teams', color: '#34D399' },
      { name: 'Research & Evidence-Based Approach', description: 'Data-driven decision making, literature review', color: '#F87171' },
      { name: 'Risk Assessment & Mitigation', description: 'Identifying and managing healthcare risks', color: '#10B981' },
      { name: 'Healthcare Technology Adoption', description: 'Implementing and optimizing health tech solutions', color: '#8B5CF6' },
      { name: 'Stakeholder Communication', description: 'Presenting findings to diverse healthcare audiences', color: '#EC4899' }
    ]
  }
};

/** Preferred location regions (matches Hiring Constraints modal) */
export const PREFERRED_LOCATION_REGIONS = [
  "North America",
  "South America",
  "Europe",
  "Asia",
  "Africa",
  "Oceania",
  "Middle East",
];

/** Preferred timezone options for work (optional) */
export const PREFERRED_TIMEZONE_OPTIONS = [
  { value: "", label: "Any timezone" },
  { value: "IST", label: "IST (India)" },
  { value: "EST", label: "EST/EDT (US East)" },
  { value: "PST", label: "PST/PDT (US West)" },
  { value: "GMT", label: "GMT/BST (UK)" },
  { value: "CET", label: "CET (Central Europe)" },
  { value: "AEST", label: "AEST (Australia)" },
  { value: "JST", label: "JST (Japan)" },
  { value: "Other", label: "Other" },
];

