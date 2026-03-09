import { TourStep } from './InteractiveTour';

export const candidateTourSteps: TourStep[] = [
  {
    id: 'nav-dashboard',
    target: '[data-tour="nav-dashboard"]',
    title: 'Dashboard',
    description: 'This is your main dashboard where you can see your Velric Score, progress, and quick stats. Come here to track your overall performance.',
    position: 'bottom'
  },
  {
    id: 'nav-missions',
    target: '[data-tour="nav-missions"]',
    title: 'Missions',
    description: 'Browse and start personalized missions to showcase your skills. Complete missions to improve your Velric Score and get noticed by recruiters.',
    position: 'bottom'
  },
  {
    id: 'nav-analytics',
    target: '[data-tour="nav-analytics"]',
    title: 'Analytics',
    description: 'View detailed analytics about your performance, mission history, and how you rank compared to other professionals.',
    position: 'bottom'
  },
  {
    id: 'nav-inbox',
    target: '[data-tour="nav-inbox"]',
    title: 'Inbox',
    description: 'Check your interview requests and messages from recruiters. Respond to opportunities here.',
    position: 'bottom'
  },
  {
    id: 'velric-score',
    target: '[data-tour="velric-score"]',
    title: 'Your Velric Score',
    description: 'Your Velric Score is a comprehensive measure of your skills and performance. Complete missions and improve your profile to increase your score.',
    position: 'right'
  },
  {
    id: 'quick-stats',
    target: '[data-tour="quick-stats"]',
    title: 'Quick Stats',
    description: 'Get a quick overview of your profile completeness, score growth, and profile views. Keep these numbers growing!',
    position: 'left'
  }
];

export const recruiterTourSteps: TourStep[] = [
  {
    id: 'ai-job-match',
    target: '[data-tour="ai-job-match"]',
    title: 'AI Job Match',
    description: 'Paste any job description and our AI will instantly find the best matching candidates ranked by fit. This is one of our most powerful features!',
    position: 'bottom'
  },
  {
    id: 'find-candidates',
    target: '[data-tour="find-candidates"]',
    title: 'Find Candidates',
    description: 'Manually search through our database of professionals. Use advanced filters to narrow down your search.',
    position: 'bottom'
  },
  {
    id: 'inbox-card',
    target: '[data-tour="inbox-card"]',
    title: 'Interview Requests',
    description: 'View and manage all scheduled interviews. See candidate responses and update interview statuses.',
    position: 'left'
  },
  {
    id: 'nav-dashboard',
    target: '[data-tour="nav-dashboard"]',
    title: 'Dashboard Navigation',
    description: 'Return to your main dashboard at any time. All your key tools and features are accessible from the navigation.',
    position: 'bottom'
  },
  {
    id: 'nav-candidates',
    target: '[data-tour="nav-candidates"]',
    title: 'Candidates',
    description: 'Search and browse top talent ranked by Velric Score. Filter by skills, experience, and more to find the perfect match.',
    position: 'left'
  },
  {
    id: 'nav-inbox',
    target: '[data-tour="nav-inbox"]',
    title: 'Inbox',
    description: 'Manage all your interview requests and candidate communications in one place.',
    position: 'left'
  }
];

