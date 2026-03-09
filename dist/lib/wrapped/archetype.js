"use strict";
// Velric Wrapped - Personality Archetype Calculation
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateArchetypeScores = calculateArchetypeScores;
exports.determineArchetype = determineArchetype;
exports.getArchetypeDetails = getArchetypeDetails;
exports.calculateAndGetArchetype = calculateAndGetArchetype;
const ARCHETYPE_DEFINITIONS = {
    speedrunner: {
        emoji: '🚀',
        name: 'The Speedrunner',
        description: 'You complete missions at lightning speed. Efficiency is your middle name.',
        traits: [
            'Lightning-fast completions',
            'Time optimization master',
            'Rapid problem solver',
            'Efficiency driven',
        ],
    },
    perfectionist: {
        emoji: '🎯',
        name: 'The Perfectionist',
        description: 'High grades are your standard. You never settle for "good enough".',
        traits: [
            'Consistently high grades',
            'Quality-focused approach',
            'Detail-oriented mindset',
            'Excellence is the baseline',
        ],
    },
    grinder: {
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
    polyglot: {
        emoji: '💻',
        name: 'The Polyglot',
        description: 'Multiple languages? No problem. You speak code fluently across the stack.',
        traits: [
            'Multi-language mastery',
            'Diverse tech stack',
            'Adaptable learner',
            'Technology agnostic',
        ],
    },
    debugger: {
        emoji: '🧪',
        name: 'The Debugger',
        description: 'Tests pass. Code works. You have an incredible eye for catching bugs.',
        traits: [
            'High test pass rate',
            'Debugging wizard',
            'First-try success',
            'Quality assurance focus',
        ],
    },
    nightOwl: {
        emoji: '🌙',
        name: 'The Night Owl',
        description: 'While others sleep, you code. Late night is when you do your best work.',
        traits: [
            'Night-time productivity',
            'Thrives after dark',
            'Unconventional hours',
            'Moon-powered coding',
        ],
    },
    climber: {
        emoji: '📈',
        name: 'The Climber',
        description: 'Your score trajectory is impressive. You are on a rapid ascent.',
        traits: [
            'Exponential growth',
            'Constantly improving',
            'Upward momentum',
            'Skill acceleration',
        ],
    },
    elite: {
        emoji: '⭐',
        name: 'The Elite',
        description: 'Top 10% and climbing. You are among the best on the platform.',
        traits: [
            'Top percentile performer',
            'Consistently excellent',
            'Platform leader',
            'Sets the bar high',
        ],
    },
    learner: {
        emoji: '🎓',
        name: 'The Learner',
        description: 'You explore everything. Diverse skills and insatiable curiosity define you.',
        traits: [
            'Diverse skill set',
            'Curiosity-driven',
            'Breadth of knowledge',
            'Never stops learning',
        ],
    },
    recruiterMagnet: {
        emoji: '💼',
        name: 'The Recruiter Magnet',
        description: "Your profile gets noticed. Recruiters can't help but check you out.",
        traits: [
            'High visibility',
            'Strong profile presence',
            'Attracts opportunities',
            'Market ready',
        ],
    },
};
function calculateArchetypeScores(data) {
    const scores = {
        speedrunner: 0,
        perfectionist: 0,
        grinder: 0,
        polyglot: 0,
        debugger: 0,
        nightOwl: 0,
        climber: 0,
        elite: 0,
        learner: 0,
        recruiterMagnet: 0,
    };
    // Speedrunner: Fast completion times (< 45 minutes average)
    if (data.avgCompletionTimeMinutes > 0 && data.avgCompletionTimeMinutes < 45) {
        scores.speedrunner = 10;
    }
    else if (data.avgCompletionTimeMinutes < 60) {
        scores.speedrunner = 5;
    }
    // Perfectionist: High average grade (> 90)
    if (data.avgGrade > 90) {
        scores.perfectionist = 10;
    }
    else if (data.avgGrade > 80) {
        scores.perfectionist = 5;
    }
    // Grinder: High mission count (> 50 missions)
    if (data.totalMissions > 50) {
        scores.grinder = 10;
    }
    else if (data.totalMissions > 25) {
        scores.grinder = 7;
    }
    else if (data.totalMissions > 10) {
        scores.grinder = 4;
    }
    // Polyglot: Multiple languages (3+ languages)
    if (data.uniqueLanguages >= 4) {
        scores.polyglot = 10;
    }
    else if (data.uniqueLanguages >= 3) {
        scores.polyglot = 7;
    }
    else if (data.uniqueLanguages >= 2) {
        scores.polyglot = 4;
    }
    // Debugger: High test pass rate (> 90%)
    if (data.testPassRate > 90) {
        scores.debugger = 10;
    }
    else if (data.testPassRate > 75) {
        scores.debugger = 5;
    }
    // Night Owl: High night-time activity (> 40%)
    if (data.nightTimeActivityPercent > 40) {
        scores.nightOwl = 10;
    }
    else if (data.nightTimeActivityPercent > 25) {
        scores.nightOwl = 5;
    }
    // Climber: High score growth (> 50%)
    if (data.scoreGrowthPercent > 50) {
        scores.climber = 10;
    }
    else if (data.scoreGrowthPercent > 25) {
        scores.climber = 6;
    }
    else if (data.scoreGrowthPercent > 10) {
        scores.climber = 3;
    }
    // Elite: Top percentile (top 10%)
    if (data.percentile <= 10) {
        scores.elite = 10;
    }
    else if (data.percentile <= 25) {
        scores.elite = 5;
    }
    // Learner: Diverse skills (10+ unique skills)
    if (data.uniqueSkills >= 15) {
        scores.learner = 10;
    }
    else if (data.uniqueSkills >= 10) {
        scores.learner = 7;
    }
    else if (data.uniqueSkills >= 5) {
        scores.learner = 4;
    }
    // Recruiter Magnet: High profile views (> 100 views)
    if (data.profileViews > 100) {
        scores.recruiterMagnet = 10;
    }
    else if (data.profileViews > 50) {
        scores.recruiterMagnet = 6;
    }
    else if (data.profileViews > 20) {
        scores.recruiterMagnet = 3;
    }
    return scores;
}
function determineArchetype(scores) {
    // Find the archetype with the highest score
    const entries = Object.entries(scores);
    const sorted = entries.sort((a, b) => b[1] - a[1]);
    // Return the highest scoring archetype
    // If tied, preference order: elite, perfectionist, grinder, climber, polyglot, learner, debugger, speedrunner, recruiterMagnet, nightOwl
    const preferenceOrder = [
        'elite',
        'perfectionist',
        'grinder',
        'climber',
        'polyglot',
        'learner',
        'debugger',
        'speedrunner',
        'recruiterMagnet',
        'nightOwl',
    ];
    const highestScore = sorted[0][1];
    const topArchetypes = sorted
        .filter(([_, score]) => score === highestScore)
        .map(([type, _]) => type);
    if (topArchetypes.length === 1) {
        return topArchetypes[0];
    }
    // If multiple archetypes have the same score, use preference order
    for (const preferred of preferenceOrder) {
        if (topArchetypes.includes(preferred)) {
            return preferred;
        }
    }
    return topArchetypes[0];
}
function getArchetypeDetails(type) {
    const definition = ARCHETYPE_DEFINITIONS[type];
    return {
        type,
        emoji: definition.emoji,
        name: definition.name,
        description: definition.description,
        traits: definition.traits,
    };
}
function calculateAndGetArchetype(data) {
    const scores = calculateArchetypeScores(data);
    const type = determineArchetype(scores);
    return getArchetypeDetails(type);
}
