"use strict";
// Dummy data for testing Velric Wrapped
Object.defineProperty(exports, "__esModule", { value: true });
exports.dummyWrappedData = void 0;
exports.dummyWrappedData = {
    user: {
        name: 'Alex Developer',
        memberSince: 'January 15, 2026',
        daysActive: 320,
        monthsActive: 11,
    },
    overview: {
        totalMissions: 47,
        velricScore: 8.5,
        percentile: 12,
        scoreGrowth: 45.2,
        topPercentageGroup: 'Top 10%',
    },
    missions: {
        v1Completed: 32,
        v2Passed: 15,
        v2Total: 18,
        avgGrade: 85.3,
        bestGrade: 'A+',
        difficulties: {
            beginner: 15,
            intermediate: 22,
            advanced: 10,
        },
        missionsPerDay: 0.15,
    },
    skills: {
        languages: [
            { name: 'JavaScript', count: 18 },
            { name: 'Python', count: 12 },
            { name: 'TypeScript', count: 10 },
            { name: 'Go', count: 5 },
            { name: 'SQL', count: 4 },
        ],
        topSkills: [
            { name: 'React', count: 15 },
            { name: 'Node.js', count: 12 },
            { name: 'API Design', count: 10 },
            { name: 'PostgreSQL', count: 8 },
            { name: 'Docker', count: 6 },
        ],
        categories: ['Frontend', 'Backend', 'DevOps', 'Database', 'Design'],
        frameworks: ['Next.js', 'Express', 'FastAPI', 'Tailwind CSS'],
        totalUniqueSkills: 24,
    },
    challenges: {
        passRate: 87,
        avgAttempts: 1.8,
        fastestCompletion: 23,
        longestCompletion: 245,
        totalHours: 87.5,
    },
    influence: {
        profileViews: 156,
        interviewRequests: 8,
        profileCompleteness: 95,
        avgRating: 4.6,
        ratings: {
            technical: 4.8,
            communication: 4.7,
            overall: 4.6,
        },
    },
    rhythm: {
        mostActiveMonth: {
            month: 'October 2026',
            count: 9,
        },
        busiestDay: 'Tuesday',
        peakHour: '9pm - 11pm',
        timeDistribution: {
            morning: 15,
            afternoon: 30,
            evening: 40,
            night: 15,
        },
        weekdayVsWeekend: {
            weekday: 72,
            weekend: 28,
        },
    },
    journey: {
        startingScore: 5.2,
        currentScore: 8.5,
        growthPercentage: 63.5,
        monthlyScores: [
            { month: 'Jan 2026', score: 5.2, date: new Date('2026-01-01') },
            { month: 'Feb 2026', score: 5.6, date: new Date('2026-02-01') },
            { month: 'Mar 2026', score: 6.0, date: new Date('2026-03-01') },
            { month: 'Apr 2026', score: 6.5, date: new Date('2026-04-01') },
            { month: 'May 2026', score: 6.9, date: new Date('2026-05-01') },
            { month: 'Jun 2026', score: 7.5, date: new Date('2026-06-01') },
            { month: 'Jul 2026', score: 7.8, date: new Date('2026-07-01') },
            { month: 'Aug 2026', score: 8.0, date: new Date('2026-08-01') },
            { month: 'Sep 2026', score: 8.3, date: new Date('2026-09-01') },
            { month: 'Oct 2026', score: 8.5, date: new Date('2026-10-01') },
        ],
        biggestJump: {
            month: 'June 2026',
            increase: 0.6,
        },
    },
    archetype: {
        type: 'grinder',
        emoji: '🔥',
        name: 'The Grinder',
        description: 'You show up. You complete missions. You never quit. Consistency is your superpower.',
        traits: [
            'Unstoppable work ethic',
            'High mission volume',
            'Persistence personified',
            'Never backs down',
        ],
    },
    generatedAt: new Date().toISOString(),
};
