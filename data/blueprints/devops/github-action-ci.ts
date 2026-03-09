import { Blueprint } from '@/types/blueprint';

export const githubActionCI: Blueprint = {
  id: 'bp_github_action_001',
  name: 'GitHub Action CI Pipeline',
  slug: 'github-action-ci',
  description: 'A GitHub Actions workflow for Node.js projects that runs linting, tests, and builds on every push and pull request.',

  category: 'devops',
  subcategory: 'ci-cd',
  language: 'javascript',
  framework: undefined,
  difficulty: 'beginner',

  code: `name: Node.js CI

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest

    strategy:
      matrix:
        node-version: [18.x, 20.x]

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js \${{ matrix.node-version }}
        uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node-version }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run linter
        run: npm run lint

      - name: Run tests
        run: npm test

      - name: Build project
        run: npm run build

      - name: Upload build artifacts
        uses: actions/upload-artifact@v4
        with:
          name: build-\${{ matrix.node-version }}
          path: dist/
          retention-days: 7`,

  codeFilename: 'ci.yml',

  testCode: `const yaml = require('js-yaml');

// The workflow content to test
const workflowContent = \`
name: Node.js CI

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest

    strategy:
      matrix:
        node-version: [18.x, 20.x]

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js \\\${{ matrix.node-version }}
        uses: actions/setup-node@v4
        with:
          node-version: \\\${{ matrix.node-version }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run linter
        run: npm run lint

      - name: Run tests
        run: npm test

      - name: Build project
        run: npm run build

      - name: Upload build artifacts
        uses: actions/upload-artifact@v4
        with:
          name: build-\\\${{ matrix.node-version }}
          path: dist/
          retention-days: 7
\`;

describe('GitHub Actions CI Workflow', () => {
  let workflow;

  beforeAll(() => {
    workflow = yaml.load(workflowContent);
  });

  test('should be valid YAML', () => {
    expect(() => yaml.load(workflowContent)).not.toThrow();
    expect(workflow).toBeDefined();
  });

  test('should have correct workflow name', () => {
    expect(workflow.name).toBe('Node.js CI');
  });

  test('should trigger on push to main and develop', () => {
    expect(workflow.on.push.branches).toContain('main');
    expect(workflow.on.push.branches).toContain('develop');
  });

  test('should trigger on pull requests to main', () => {
    expect(workflow.on.pull_request.branches).toContain('main');
  });

  test('should run on ubuntu-latest', () => {
    expect(workflow.jobs.build['runs-on']).toBe('ubuntu-latest');
  });

  test('should test multiple Node.js versions', () => {
    const nodeVersions = workflow.jobs.build.strategy.matrix['node-version'];
    expect(nodeVersions).toContain('18.x');
    expect(nodeVersions).toContain('20.x');
  });

  test('should have all required steps', () => {
    const steps = workflow.jobs.build.steps;
    const stepNames = steps.map(step => step.name);

    expect(stepNames).toContain('Checkout repository');
    expect(stepNames).toContain('Install dependencies');
    expect(stepNames).toContain('Run linter');
    expect(stepNames).toContain('Run tests');
    expect(stepNames).toContain('Build project');
  });

  test('should use npm ci for installing dependencies', () => {
    const installStep = workflow.jobs.build.steps.find(
      step => step.name === 'Install dependencies'
    );
    expect(installStep.run).toBe('npm ci');
  });

  test('should upload build artifacts', () => {
    const uploadStep = workflow.jobs.build.steps.find(
      step => step.name === 'Upload build artifacts'
    );
    expect(uploadStep).toBeDefined();
    expect(uploadStep.uses).toContain('actions/upload-artifact');
  });
});`,

  testFilename: 'ci.test.js',
  testFramework: 'jest',
  expectedTestCount: 9,
  testDependencies: {
    'js-yaml': '^4.1.0',
  },

  targetFunctions: [
    {
      name: 'workflow',
      startLine: 1,
      endLine: 48,
      sabotageIdeas: [
        'Use outdated Node.js version (14.x instead of 18.x)',
        'Remove the test step entirely',
        'Use npm install instead of npm ci',
        'Wrong trigger event (only on push, not pull_request)',
        'Missing checkout step',
        'Wrong branch names in triggers'
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the CI pipeline bug in {{companyName}}'s {{projectType}}",
    descriptionTemplate: "{{companyName}}'s CI pipeline is failing or not running correctly. The GitHub Actions workflow has a configuration issue that needs to be fixed.",
    contextTemplate: `You're a DevOps engineer at {{companyName}}, a {{industry}} company.

Your team's {{projectType}} CI pipeline has been having issues:
- Tests aren't running on pull requests
- The pipeline is using an outdated Node.js version
- Some critical steps are missing or misconfigured

The bug is in the GitHub Actions workflow YAML file. Your task is to find and fix it.

The pipeline should checkout code, install dependencies, run linting, run tests, and build the project.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        options: ['DevOpsHub', 'CIPipeline', 'BuildFlow', 'AutoDeploy', 'GitRunner']
      },
      {
        name: 'projectType',
        type: 'domain',
        options: ['Node.js API', 'React frontend', 'fullstack application', 'npm package']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['developer tools', 'cloud infrastructure', 'open source', 'enterprise SaaS']
      }
    ]
  },

  skills: ['GitHub Actions', 'CI/CD', 'YAML', 'Node.js', 'DevOps'],
  industries: ['Technology', 'DevOps', 'Developer Tools'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
