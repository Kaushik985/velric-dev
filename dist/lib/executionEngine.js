"use strict";
/**
 * Execution Engine
 * Server-side Jest execution for V2 mission testing
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeTests = executeTests;
exports.validateSabotage = validateSabotage;
exports.filterTestsToInclude = filterTestsToInclude;
exports.extractPrimaryError = extractPrimaryError;
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const uuid_1 = require("uuid");
// ============================================
// CONSTANTS
// ============================================
const DEFAULT_TIMEOUT = 30000; // 30 seconds
const MAX_OUTPUT_LENGTH = 50000; // Truncate output if too long
/**
 * Build package.json with dynamic dependencies
 */
function buildPackageJson(testDependencies = {}) {
    // Always include jest-environment-jsdom for tests that need DOM APIs
    // Include Babel for ES6 module transformation
    const devDependencies = {
        jest: '^29.7.0',
        'jest-environment-jsdom': '^29.7.0',
        'babel-jest': '^29.7.0',
        '@babel/core': '^7.23.0',
        '@babel/preset-env': '^7.23.0',
        '@babel/preset-react': '^7.23.0',
        ...testDependencies,
    };
    // Auto-detect React tests by checking for React-related dependencies
    const hasReactDeps = '@testing-library/react' in testDependencies ||
        'react' in testDependencies ||
        'react-dom' in testDependencies;
    const testEnvironment = hasReactDeps ? 'jsdom' : 'node';
    return {
        name: 'velric-test-runner',
        version: '1.0.0',
        scripts: {
            test: 'jest --json --outputFile=results.json',
        },
        devDependencies,
        jest: {
            testEnvironment,
            testMatch: ['**/*.test.js', '**/*.test.jsx', '**/*.spec.js'],
            verbose: true,
            testTimeout: 10000,
            // Use 'babel-jest' string so Jest reads babel.config.js from the temp directory
            transform: {
                '^.+\\.(js|jsx)$': 'babel-jest',
            },
            transformIgnorePatterns: [
                '/node_modules/(?!(@testing-library/react|@testing-library/jest-dom)/)',
            ],
        },
    };
}
// ============================================
// MAIN FUNCTIONS
// ============================================
/**
 * Execute user code against test suite
 */
async function executeTests(params) {
    const { code, codeFilename, testCode, testFilename, language, timeout = DEFAULT_TIMEOUT, testDependencies = {}, } = params;
    const startTime = Date.now();
    let tempDir = null;
    try {
        // Validate language is supported
        const supportedLanguages = ['javascript', 'typescript', 'python', 'sql'];
        if (!supportedLanguages.includes(language)) {
            console.error(`[ExecutionEngine] Unsupported language: ${language}`);
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                stdout: '',
                stderr: '',
                executionTime: Date.now() - startTime,
                error: `Unsupported language: ${language}. Supported languages are: ${supportedLanguages.join(', ')}`,
            };
        }
        // Validate testCode is non-empty
        if (!testCode || testCode.trim().length === 0) {
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                stdout: '',
                stderr: '',
                executionTime: Date.now() - startTime,
                error: 'Test code is empty or missing. Cannot execute tests.',
            };
        }
        // Step 1: Create temp directory
        tempDir = await createTempDirectory();
        console.log(`[ExecutionEngine] Created temp directory: ${tempDir}`);
        // Step 2: Write files
        await writeTestFiles(tempDir, code, codeFilename, testCode, testFilename);
        // BRANCH BASED ON LANGUAGE
        if (language === 'python') {
            const pythonResult = await executePythonTests(tempDir, codeFilename, testFilename, testDependencies, timeout, startTime);
            return {
                ...pythonResult,
                executionTime: Date.now() - startTime,
            };
        }
        else if (language === 'sql') {
            const sqlResult = await executeSQLTests(tempDir, codeFilename, testFilename, testDependencies, timeout, startTime);
            return {
                ...sqlResult,
                executionTime: Date.now() - startTime,
            };
        }
        // JavaScript/TypeScript: Jest execution flow
        // Step 3: Write package.json with Jest config and dependencies
        const packageJson = buildPackageJson(testDependencies);
        const packageJsonPath = path.join(tempDir, 'package.json');
        await fs_1.promises.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2));
        console.log(`[ExecutionEngine] Dependencies: jest + ${Object.keys(testDependencies).join(', ') || 'none'}`);
        console.log(`[ExecutionEngine] Jest testMatch pattern: ${packageJson.jest.testMatch.join(', ')}`);
        console.log(`[ExecutionEngine] Jest testEnvironment: ${packageJson.jest.testEnvironment}`);
        // Step 3.5: Write babel.config.js for ES6 module transformation
        const hasReactDeps = '@testing-library/react' in testDependencies ||
            'react' in testDependencies ||
            'react-dom' in testDependencies;
        // Build proper Babel config with preset options
        const babelPresets = [
            ['@babel/preset-env', { targets: { node: 'current' } }]
        ];
        if (hasReactDeps) {
            babelPresets.push(['@babel/preset-react', { runtime: 'automatic' }]);
        }
        const babelConfigContent = `module.exports = {
  presets: ${JSON.stringify(babelPresets, null, 2)},
};`;
        const babelConfigPath = path.join(tempDir, 'babel.config.js');
        await fs_1.promises.writeFile(babelConfigPath, babelConfigContent);
        console.log(`[ExecutionEngine] ✓ Created babel.config.js with presets: ${babelPresets.map(p => Array.isArray(p) ? p[0] : p).join(', ')}`);
        // Step 4: Install dependencies (just jest)
        // Use at least 60 seconds for install, or timeout/2 if timeout is larger
        const installTimeout = Math.max(60000, timeout / 2);
        const installResult = await runCommand('npm', ['install', '--silent'], tempDir, installTimeout);
        if (!installResult.success) {
            console.error(`[ExecutionEngine] Failed to install dependencies: ${installResult.stderr}`);
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                stdout: installResult.stdout,
                stderr: installResult.stderr,
                executionTime: Date.now() - startTime,
                error: `Failed to install dependencies: ${installResult.stderr}`,
            };
        }
        // Step 5: Run Jest
        console.log(`[ExecutionEngine] Running Jest command: npm test (in ${tempDir})`);
        // Log Jest config for debugging
        console.log(`[ExecutionEngine] Jest config:`, JSON.stringify({
            testEnvironment: packageJson.jest.testEnvironment,
            testMatch: packageJson.jest.testMatch,
            transform: packageJson.jest.transform,
            transformIgnorePatterns: packageJson.jest.transformIgnorePatterns,
        }, null, 2));
        const testResult = await runCommand('npm', ['test'], tempDir, timeout);
        // Debug logging for Jest output
        console.log(`[ExecutionEngine] Jest execution completed. Success: ${testResult.success}`);
        console.log(`[ExecutionEngine] Jest stdout length: ${testResult.stdout.length} chars`);
        console.log(`[ExecutionEngine] Jest stderr length: ${testResult.stderr.length} chars`);
        // If Jest failed, log full error output for debugging
        if (!testResult.success || testResult.stderr.length > 0) {
            console.warn(`[ExecutionEngine] ⚠️ Jest execution had issues. Full stderr:`);
            console.warn(testResult.stderr);
            if (testResult.stdout) {
                console.warn(`[ExecutionEngine] Full stdout:`);
                console.warn(testResult.stdout);
            }
        }
        // If Jest found 0 tests, log full output for debugging
        if (testResult.stdout.includes('No tests found') || testResult.stdout.includes('Tests: 0')) {
            console.warn(`[ExecutionEngine] ⚠️ Jest found 0 tests! Full output:`);
            console.warn(`[ExecutionEngine] STDOUT:\n${testResult.stdout}`);
            console.warn(`[ExecutionEngine] STDERR:\n${testResult.stderr}`);
            // List files in temp directory to verify test file exists
            const filesInDir = await fs_1.promises.readdir(tempDir);
            console.log(`[ExecutionEngine] Files in temp directory: ${filesInDir.join(', ')}`);
            // Check if test file exists and matches Jest pattern
            const testFileExists = filesInDir.includes(path.basename(testFilename));
            console.log(`[ExecutionEngine] Test file exists: ${testFileExists}`);
            if (testFileExists) {
                const testFilePath = path.join(tempDir, path.basename(testFilename));
                const testFileContent = await fs_1.promises.readFile(testFilePath, 'utf-8');
                console.log(`[ExecutionEngine] Test file content length: ${testFileContent.length} chars`);
                console.log(`[ExecutionEngine] Test file content:\n${testFileContent}`);
            }
        }
        // Step 6: Parse results
        const executionTime = Date.now() - startTime;
        const parsedResults = await parseJestResults(tempDir, testResult);
        return {
            ...parsedResults,
            stdout: truncateOutput(testResult.stdout),
            stderr: truncateOutput(testResult.stderr),
            executionTime,
        };
    }
    catch (error) {
        console.error('[ExecutionEngine] Error:', error);
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            stdout: '',
            stderr: '',
            executionTime: Date.now() - startTime,
            error: error.message || 'Unknown error during execution',
        };
    }
    finally {
        // Cleanup
        if (tempDir) {
            await cleanupTempDirectory(tempDir);
        }
    }
}
/**
 * Execute Python tests using pytest
 */
async function executePythonTests(tempDir, codeFilename, testFilename, testDependencies, timeout, startTime) {
    // Step 3: Create requirements.txt with pytest-json-report + user dependencies
    const pythonDependencies = {
        'pytest-json-report': '>=1.5.0', // Always include for JSON output
        ...testDependencies, // User-specified dependencies
    };
    // Convert npm version syntax to pip syntax
    // npm: ^1.24.0 → pip: >=1.24.0
    // npm: ~1.24.0 → pip: >=1.24.0,<1.25.0
    const requirementsContent = Object.entries(pythonDependencies)
        .map(([pkg, version]) => {
        let pipVersion = version;
        // Convert npm caret (^) to pip >=
        if (version.startsWith('^')) {
            pipVersion = '>=' + version.slice(1);
        }
        // Convert npm tilde (~) to pip >=
        else if (version.startsWith('~')) {
            pipVersion = '>=' + version.slice(1);
        }
        return `${pkg}${pipVersion}`;
    })
        .join('\n');
    const requirementsPath = path.join(tempDir, 'requirements.txt');
    await fs_1.promises.writeFile(requirementsPath, requirementsContent);
    console.log(`[ExecutionEngine] Created requirements.txt with ${Object.keys(pythonDependencies).length} packages`);
    // Step 4: Install dependencies
    // Use at least 60 seconds for install, or timeout/2 if timeout is larger
    const installTimeout = Math.max(60000, timeout / 2);
    console.log(`[ExecutionEngine] Installing Python dependencies...`);
    const installResult = await runCommand('python3', ['-m', 'pip', 'install', '-r', 'requirements.txt', '--target', '.', '--quiet'], tempDir, installTimeout);
    if (!installResult.success) {
        console.error(`[ExecutionEngine] Failed to install Python dependencies: ${installResult.stderr}`);
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            stdout: installResult.stdout,
            stderr: installResult.stderr,
            error: `Failed to install Python dependencies: ${installResult.stderr}`,
        };
    }
    // Step 5: Run pytest with JSON output
    console.log(`[ExecutionEngine] Running pytest command in ${tempDir}`);
    // Use pytest-json-report plugin for structured JSON output
    // Command: pytest --json-report --json-report-file=results.json --tb=short -v
    const testResult = await runCommand('python3', [
        '-m', 'pytest',
        testFilename,
        '--json-report',
        '--json-report-file=results.json',
        '--tb=short',
        '-v'
    ], tempDir, timeout);
    console.log(`[ExecutionEngine] Pytest execution completed. Success: ${testResult.success}`);
    console.log(`[ExecutionEngine] Pytest stdout length: ${testResult.stdout.length} chars`);
    console.log(`[ExecutionEngine] Pytest stderr length: ${testResult.stderr.length} chars`);
    // If pytest failed, log full error output for debugging
    if (!testResult.success || testResult.stderr.length > 0) {
        console.warn(`[ExecutionEngine] ⚠️ Pytest execution had issues. Full stderr:`);
        console.warn(testResult.stderr);
        if (testResult.stdout) {
            console.warn(`[ExecutionEngine] Full stdout:`);
            console.warn(testResult.stdout);
        }
    }
    // Step 6: Parse results
    const parsedResults = await parsePytestResults(tempDir, testResult);
    return {
        ...parsedResults,
        stdout: truncateOutput(testResult.stdout),
        stderr: truncateOutput(testResult.stderr),
    };
}
/**
 * Execute SQL tests using PostgreSQL + pgTAP
 */
async function executeSQLTests(tempDir, codeFilename, testFilename, testDependencies, timeout, startTime) {
    // Generate unique database name
    const dbName = `velric_test_${(0, uuid_1.v4)().replace(/-/g, '_')}`;
    try {
        // Step 1: Create temp database
        console.log(`[ExecutionEngine] Creating temp PostgreSQL database: ${dbName}`);
        const createDbResult = await runCommand('psql', ['-U', 'postgres', '-c', `"CREATE DATABASE ${dbName};"`], tempDir, 30000);
        if (!createDbResult.success) {
            console.error(`[ExecutionEngine] Failed to create test database`);
            console.error(`[ExecutionEngine] stdout: ${createDbResult.stdout}`);
            console.error(`[ExecutionEngine] stderr: ${createDbResult.stderr}`);
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                stdout: createDbResult.stdout,
                stderr: createDbResult.stderr,
                error: `Failed to create test database: ${createDbResult.stderr}`,
            };
        }
        console.log(`[ExecutionEngine] ✓ Database created successfully: ${dbName}`);
        // Step 2: Install pgTAP extension
        console.log(`[ExecutionEngine] Installing pgTAP extension`);
        await runCommand('psql', ['-U', 'postgres', '-d', dbName, '-c', '"CREATE EXTENSION IF NOT EXISTS pgtap;"'], tempDir, 30000);
        // Step 3: Run user's SQL code (setup tables, indexes, etc.)
        console.log(`[ExecutionEngine] Running user SQL code: ${codeFilename}`);
        const codeFilePath = path.join(tempDir, codeFilename);
        const runCodeResult = await runCommand('psql', ['-U', 'postgres', '-d', dbName, '-f', codeFilePath], tempDir, timeout);
        if (!runCodeResult.success) {
            console.warn(`[ExecutionEngine] SQL code execution had warnings/errors`);
            console.warn(runCodeResult.stderr);
        }
        // Step 4: Run pgTAP tests
        console.log(`[ExecutionEngine] Running pgTAP tests: ${testFilename}`);
        const testFilePath = path.join(tempDir, testFilename);
        const testResult = await runCommand('psql', ['-U', 'postgres', '-d', dbName, '-f', testFilePath], tempDir, timeout);
        console.log(`[ExecutionEngine] pgTAP execution completed`);
        console.log(`[ExecutionEngine] pgTAP stdout length: ${testResult.stdout.length} chars`);
        // Step 5: Parse TAP output
        const parsedResults = parseTAPOutput(testResult.stdout);
        return {
            ...parsedResults,
            stdout: truncateOutput(testResult.stdout),
            stderr: truncateOutput(testResult.stderr),
        };
    }
    catch (error) {
        console.error(`[ExecutionEngine] SQL test execution error:`, error);
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            stdout: '',
            stderr: error.message,
            error: `SQL test execution failed: ${error.message}`,
        };
    }
    finally {
        // Step 6: Cleanup - Drop temp database
        try {
            console.log(`[ExecutionEngine] Dropping temp database: ${dbName}`);
            await runCommand('psql', ['-U', 'postgres', '-c', `"DROP DATABASE IF EXISTS ${dbName};"`], tempDir, 30000);
        }
        catch (cleanupError) {
            console.error(`[ExecutionEngine] Failed to cleanup database ${dbName}:`, cleanupError);
        }
    }
}
/**
 * Parse pytest JSON results from pytest-json-report plugin
 *
 * pytest-json-report format:
 * {
 *   "created": <timestamp>,
 *   "duration": <seconds>,
 *   "exitCode": <0 for pass, >0 for fail>,
 *   "summary": {
 *     "total": <int>,
 *     "passed": <int>,
 *     "failed": <int>
 *   },
 *   "tests": [
 *     {
 *       "nodeid": "test_file.py::test_name",
 *       "outcome": "passed" | "failed" | "skipped" | "error",
 *       "duration": <seconds>,
 *       "call": {
 *         "outcome": "passed" | "failed",
 *         "longrepr": "<error message if failed>"
 *       }
 *     }
 *   ]
 * }
 */
async function parsePytestResults(tempDir, cmdResult) {
    try {
        const resultsPath = path.join(tempDir, 'results.json');
        // Check if results.json exists
        let resultsJson;
        try {
            resultsJson = await fs_1.promises.readFile(resultsPath, 'utf-8');
            console.log(`[ExecutionEngine] ✓ Found pytest results.json (${resultsJson.length} chars)`);
        }
        catch (error) {
            console.warn(`[ExecutionEngine] ⚠️ pytest results.json not found at ${resultsPath}`);
            console.warn(`[ExecutionEngine] This usually means pytest failed before completing test execution.`);
            console.log(`[ExecutionEngine] Falling back to stdout/stderr parsing`);
            return parsePytestOutputFallback(cmdResult);
        }
        const pytestResults = JSON.parse(resultsJson);
        console.log(`[ExecutionEngine] Pytest JSON parsed. Total tests: ${pytestResults.summary?.total || 0}`);
        const testResults = [];
        let passedTests = 0;
        let failedTests = 0;
        // Parse test results from pytest-json-report format
        for (const test of pytestResults.tests || []) {
            const status = test.outcome === 'passed' ? 'passed' : 'failed';
            // Extract test name from nodeid (e.g., "test_calculator.py::test_add" -> "test_add")
            const testName = test.nodeid.split('::').pop() || test.nodeid;
            // Extract error message from call.longrepr if test failed
            let errorMessage;
            if (status === 'failed' && test.call?.longrepr) {
                errorMessage = typeof test.call.longrepr === 'string'
                    ? test.call.longrepr
                    : JSON.stringify(test.call.longrepr);
            }
            testResults.push({
                name: testName,
                status,
                duration: (test.duration || 0) * 1000, // Convert seconds to milliseconds
                errorMessage,
            });
            if (status === 'passed') {
                passedTests++;
            }
            else {
                failedTests++;
            }
        }
        const totalTests = pytestResults.summary?.total || (passedTests + failedTests);
        // Handle 0 tests case
        if (totalTests === 0) {
            console.error(`[ExecutionEngine] ❌ Found 0 tests in pytest results!`);
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                error: 'No tests found or executed. Test file may be empty or pytest could not find test files.',
            };
        }
        const passed = totalTests > 0 && failedTests === 0 && passedTests > 0;
        return {
            success: true,
            passed,
            totalTests,
            passedTests,
            failedTests,
            testResults,
        };
    }
    catch (error) {
        console.error(`[ExecutionEngine] Failed to parse pytest JSON results: ${error.message}`);
        console.log('[ExecutionEngine] Falling back to output parsing');
        return parsePytestOutputFallback(cmdResult);
    }
}
/**
 * Fallback parser for pytest output when JSON is unavailable
 * Parses pytest's text output format
 */
function parsePytestOutputFallback(cmdResult) {
    console.log(`[ExecutionEngine] Using pytest fallback parser (JSON not available)`);
    const output = cmdResult.stdout + cmdResult.stderr;
    console.log(`[ExecutionEngine] Combined output length: ${output.length} chars`);
    // Try to extract test counts from pytest output
    // Pattern: "==== X passed, Y failed in Z.ZZs ===="
    // Or: "==== X passed in Z.ZZs ===="
    const testSummaryMatch = output.match(/=+\s*(\d+)\s+passed(?:,\s*(\d+)\s+failed)?.*in\s+[\d.]+s\s*=+/);
    if (testSummaryMatch) {
        const passedTests = parseInt(testSummaryMatch[1], 10);
        const failedTests = parseInt(testSummaryMatch[2] || '0', 10);
        const totalTests = passedTests + failedTests;
        console.log(`[ExecutionEngine] Found test counts: ${passedTests} passed, ${failedTests} failed`);
        if (totalTests === 0) {
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                error: 'No tests found or executed',
            };
        }
        return {
            success: true,
            passed: failedTests === 0 && passedTests > 0,
            totalTests,
            passedTests,
            failedTests,
            testResults: [], // Can't extract individual results without JSON
        };
    }
    // Check for "no tests ran" or "no tests collected"
    const noTestsFound = output.includes('no tests ran') ||
        output.includes('no tests collected') ||
        output.includes('collected 0 items');
    if (noTestsFound) {
        console.error(`[ExecutionEngine] ❌ Pytest found no tests`);
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            error: 'No tests found or executed',
        };
    }
    // Check for passed/failed indicators
    const hasPassed = output.includes('passed') || output.includes('PASSED');
    const hasFailed = output.includes('failed') || output.includes('FAILED') || output.includes('ERROR');
    return {
        success: hasPassed || hasFailed,
        passed: !hasFailed && hasPassed,
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        testResults: [],
    };
}
/**
 * Parse TAP (Test Anything Protocol) output from pgTAP
 *
 * TAP Format:
 * 1..5              # Test plan: 5 tests
 * ok 1 - Test name
 * not ok 2 - Failed test
 * # Diagnostic message
 * ok 3 - Another test
 *
 * @param tapOutput - Raw TAP output string
 * @returns Parsed test results
 */
function parseTAPOutput(tapOutput) {
    console.log(`[ExecutionEngine] Parsing TAP output (${tapOutput.length} chars)`);
    const lines = tapOutput.split('\n');
    const testResults = [];
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;
    // Parse test plan (e.g., "1..5")
    const planMatch = tapOutput.match(/^1\.\.(\d+)/m);
    if (planMatch) {
        totalTests = parseInt(planMatch[1], 10);
        console.log(`[ExecutionEngine] TAP plan: expecting ${totalTests} tests`);
    }
    // Parse individual test results
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        // Match: "ok 1 - Test description" or "not ok 2 - Test description"
        const testMatch = line.match(/^(ok|not ok)\s+(\d+)\s*-?\s*(.*)$/);
        if (testMatch) {
            const [, status, testNumber, description] = testMatch;
            const passed = status === 'ok';
            // Look for diagnostic info on next lines (starts with #)
            let errorMessage;
            if (!passed) {
                const diagnostics = [];
                for (let j = i + 1; j < lines.length && lines[j].trim().startsWith('#'); j++) {
                    diagnostics.push(lines[j].trim().substring(1).trim());
                }
                if (diagnostics.length > 0) {
                    errorMessage = diagnostics.join('\n');
                }
            }
            testResults.push({
                name: description || `Test ${testNumber}`,
                status: passed ? 'passed' : 'failed',
                duration: 0, // pgTAP doesn't provide duration
                errorMessage,
            });
            if (passed) {
                passedTests++;
            }
            else {
                failedTests++;
            }
        }
    }
    // If no plan found, use parsed test count
    if (totalTests === 0) {
        totalTests = testResults.length;
    }
    // Handle 0 tests
    if (totalTests === 0) {
        console.error(`[ExecutionEngine] No tests found in TAP output`);
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            error: 'No tests found in TAP output',
        };
    }
    const passed = totalTests > 0 && failedTests === 0 && passedTests > 0;
    console.log(`[ExecutionEngine] TAP parsing complete: ${passedTests}/${totalTests} passed`);
    return {
        success: true,
        passed,
        totalTests,
        passedTests,
        failedTests,
        testResults,
    };
}
/**
 * Validate sabotage - ensure sabotaged code fails tests, gold code passes
 */
async function validateSabotage(params) {
    const { sabotagedCode, goldCode, testCode, codeFilename, testFilename, language = 'javascript', testDependencies = {} } = params;
    try {
        // Test 1: Sabotaged code should FAIL tests
        console.log('[ExecutionEngine] Validating sabotaged code fails tests...');
        const sabotagedResult = await executeTests({
            code: sabotagedCode,
            codeFilename,
            testCode,
            testFilename,
            language,
            timeout: 60000, // Give more time for validation
            testDependencies,
        });
        if (!sabotagedResult.success) {
            return {
                valid: false,
                sabotagedTestsFail: false,
                goldTestsPass: false,
                totalTests: sabotagedResult.totalTests,
                passedTests: sabotagedResult.passedTests,
                failedTests: sabotagedResult.failedTests,
                testResults: sabotagedResult.testResults,
                error: `Sabotaged code execution failed: ${sabotagedResult.error}`,
            };
        }
        // Code must be broken - ALL tests must fail
        const failureThreshold = 1.0; // 100% of tests must fail
        const minFailedTests = sabotagedResult.totalTests; // All tests must fail
        const codeIsBroken = sabotagedResult.failedTests >= minFailedTests;
        const failureRate = sabotagedResult.totalTests > 0
            ? (sabotagedResult.failedTests / sabotagedResult.totalTests * 100).toFixed(1)
            : '0.0';
        if (!codeIsBroken) {
            console.log(`[ExecutionEngine] Code is not broken enough: ${sabotagedResult.passedTests}/${sabotagedResult.totalTests} tests pass (${100 - parseFloat(failureRate)}% passing, ${failureRate}% failing). ALL tests must fail (${minFailedTests} tests must fail)`);
        }
        else {
            console.log(`[ExecutionEngine] Code is broken enough: ${sabotagedResult.failedTests}/${sabotagedResult.totalTests} tests fail (${failureRate}% failure, all tests failing)`);
        }
        // Test 2: Gold code should PASS tests
        console.log('[ExecutionEngine] Validating gold code passes tests...');
        const goldResult = await executeTests({
            code: goldCode,
            codeFilename,
            testCode,
            testFilename,
            language,
            timeout: 60000,
            testDependencies,
        });
        if (!goldResult.success) {
            return {
                valid: false,
                sabotagedTestsFail: codeIsBroken,
                goldTestsPass: false,
                totalTests: sabotagedResult.totalTests,
                passedTests: sabotagedResult.passedTests,
                failedTests: sabotagedResult.failedTests,
                testResults: sabotagedResult.testResults,
                error: `Gold code execution failed: ${goldResult.error}`,
            };
        }
        const goldTestsPass = goldResult.passed;
        return {
            valid: codeIsBroken && goldTestsPass,
            sabotagedTestsFail: codeIsBroken,
            goldTestsPass,
            totalTests: sabotagedResult.totalTests,
            passedTests: sabotagedResult.passedTests,
            failedTests: sabotagedResult.failedTests,
            testResults: sabotagedResult.testResults, // Include individual test results
            error: !codeIsBroken
                ? `Code is not broken enough: ${sabotagedResult.passedTests}/${sabotagedResult.totalTests} tests pass (${100 - parseFloat(failureRate)}% passing). At least 80% of tests must fail (${minFailedTests}+ tests must fail, currently only ${sabotagedResult.failedTests} tests fail).`
                : !goldTestsPass
                    ? 'Gold code should pass tests but failed'
                    : undefined,
        };
    }
    catch (error) {
        console.error('[ExecutionEngine] Validation error:', error);
        return {
            valid: false,
            sabotagedTestsFail: false,
            goldTestsPass: false,
            totalTests: undefined,
            passedTests: undefined,
            failedTests: undefined,
            testResults: undefined,
            error: error.message || 'Unknown validation error',
        };
    }
}
/**
 * Filter test code to only include tests that match the provided failing test names
 * Supports Jest describe/test/it blocks
 *
 * Jest test names are typically in format:
 * - "Test Name" (simple)
 * - "Describe Name > Test Name" (nested)
 * - "Describe Name > Nested Describe > Test Name" (deeply nested)
 */
function filterTestsToInclude(testCode, failingTestNames) {
    if (failingTestNames.length === 0) {
        console.warn('[ExecutionEngine] No failing test names provided for filtering, returning original test code');
        return testCode;
    }
    console.log(`[ExecutionEngine] ================================================================================`);
    console.log(`[ExecutionEngine] FILTERING TESTS TO INCLUDE ONLY FAILING TESTS`);
    console.log(`[ExecutionEngine] ================================================================================`);
    console.log(`[ExecutionEngine] Total failing tests: ${failingTestNames.length}`);
    console.log(`[ExecutionEngine] Failing test names (first 10):`, failingTestNames.slice(0, 10));
    console.log(`[ExecutionEngine] All failing test names:`, JSON.stringify(failingTestNames, null, 2));
    // Normalize test names - Jest uses spaces between describe blocks
    const normalizedNames = new Set(failingTestNames.map(name => name.trim().replace(/\s+/g, ' ')));
    console.log(`[ExecutionEngine] Normalized test names (first 10):`, Array.from(normalizedNames).slice(0, 10));
    // Build a Set of describe paths that contain failing tests
    // This includes all parent describe paths for each failing test
    const includedDescribePaths = new Set();
    for (const testName of normalizedNames) {
        // Jest format: "Form Validator validateEmail should accept valid email addresses"
        // Extract all possible describe paths from this test name
        const parts = testName.split(' ');
        // Add each prefix as a potential describe path
        for (let i = 1; i < parts.length; i++) {
            const describePath = parts.slice(0, i).join(' ');
            includedDescribePaths.add(describePath);
        }
    }
    console.log(`[ExecutionEngine] Included describe paths (${includedDescribePaths.size} total):`, Array.from(includedDescribePaths).slice(0, 20));
    const lines = testCode.split('\n');
    const filteredLines = [];
    const describeStack = [];
    const blockStack = []; // Track blocks with their opening brace depth
    const includedDescribes = new Set(); // Track which describe blocks we're including
    let braceDepth = 0; // Simple brace counter: 0 = top level, >0 = inside a block
    let isInIncludedBlock = false; // Are we currently inside an included describe/test block?
    // First pass: include all imports and setup code at the top (before first describe/test)
    let i = 0;
    let inMultiLineDeclaration = false;
    let braceCount = 0;
    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        const isDescribeOrTest = /^(describe|test|it)\s*\(/.test(trimmed);
        if (isDescribeOrTest && !inMultiLineDeclaration) {
            break;
        }
        if ((trimmed.startsWith('const ') || trimmed.startsWith('let ') || trimmed.startsWith('var ')) &&
            trimmed.includes('{') && !trimmed.includes('}')) {
            inMultiLineDeclaration = true;
            braceCount = (trimmed.match(/{/g) || []).length - (trimmed.match(/}/g) || []).length;
        }
        else if (inMultiLineDeclaration) {
            const openBraces = (trimmed.match(/{/g) || []).length;
            const closeBraces = (trimmed.match(/}/g) || []).length;
            braceCount += openBraces - closeBraces;
            if (braceCount <= 0) {
                inMultiLineDeclaration = false;
                braceCount = 0;
            }
        }
        const shouldKeep = inMultiLineDeclaration ||
            trimmed.startsWith('import ') ||
            trimmed.startsWith('const ') ||
            trimmed.startsWith('let ') ||
            trimmed.startsWith('var ') ||
            trimmed.startsWith('function ') ||
            trimmed.startsWith('global.') ||
            trimmed.startsWith('window.') ||
            trimmed.includes('require(') ||
            trimmed.startsWith('//') ||
            trimmed.startsWith('/*') ||
            trimmed.startsWith('*') ||
            trimmed === '' ||
            (inMultiLineDeclaration && /^[a-zA-Z_$][a-zA-Z0-9_$]*\s*,?\s*$/.test(trimmed));
        if (shouldKeep) {
            filteredLines.push(line);
        }
        else if (trimmed.length > 0) {
            filteredLines.push(line);
        }
        i++;
    }
    console.log(`[ExecutionEngine] [DEBUG] First pass complete: kept ${filteredLines.length} lines of setup code`);
    console.log(`[ExecutionEngine] [DEBUG] Starting second pass at line ${i + 1}/${lines.length}`);
    // Second pass: process test blocks with simplified logic
    for (; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        const describeMatch = trimmed.match(/^(describe|describe\.skip|describe\.only)\s*\(['"`]([^'"`]+)['"`]/);
        const testMatch = trimmed.match(/^(test|it|test\.skip|it\.skip|test\.only|it\.only)\s*\(['"`]([^'"`]+)['"`]/);
        const hookMatch = trimmed.match(/^(beforeEach|afterEach|beforeAll|afterAll)\s*\(/);
        // Track braces
        const openBraces = (line.match(/{/g) || []).length;
        const closeBraces = (line.match(/}/g) || []).length;
        const previousBraceDepth = braceDepth;
        braceDepth += openBraces - closeBraces;
        // Always include hooks (beforeEach, afterEach, etc.) if we're in an included describe block
        if (hookMatch) {
            const hookName = hookMatch[1];
            if (isInIncludedBlock) {
                // Track this hook block (before we update braceDepth)
                blockStack.push({ type: 'test', name: hookName, braceDepth: braceDepth });
                filteredLines.push(line);
                console.log(`[ExecutionEngine] [DEBUG] ✓ Including hook: ${hookName} (line ${i + 1})`);
                console.log(`[ExecutionEngine] [DEBUG]   describeStack: [${describeStack.join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   blockStack: [${blockStack.map(b => `${b.type}:${b.name}@${b.braceDepth}`).join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   braceDepth: ${braceDepth} -> ${braceDepth + openBraces}`);
                // Continue to next iteration - braces are already tracked above
                continue;
            }
            else {
                // Skip this hook block
                console.log(`[ExecutionEngine] [DEBUG] ✗ Skipping hook: ${hookName} (line ${i + 1}, not in included block)`);
                let skipDepth = 1;
                let j = i + 1;
                let skippedLines = 0;
                while (j < lines.length && skipDepth > 0) {
                    const skipLine = lines[j];
                    const skipOpen = (skipLine.match(/{/g) || []).length;
                    const skipClose = (skipLine.match(/}/g) || []).length;
                    skipDepth += skipOpen - skipClose;
                    j++;
                    skippedLines++;
                }
                console.log(`[ExecutionEngine] [DEBUG]   Skipped ${skippedLines} lines (from ${i + 1} to ${j})`);
                i = j - 1;
                // Don't track braces for skipped hooks - they're already skipped
                continue;
            }
        }
        if (describeMatch) {
            const describeName = describeMatch[2];
            describeStack.push(describeName);
            const fullPath = describeStack.join(' > ');
            const fullPathJestFormat = fullPath.replace(/\s*>\s*/g, ' ');
            // Track this block with its opening brace depth (before we add openBraces)
            blockStack.push({ type: 'describe', name: describeName, braceDepth: braceDepth });
            // Check if this describe path contains failing tests
            const shouldInclude = includedDescribePaths.has(fullPathJestFormat) ||
                Array.from(normalizedNames).some(name => name.startsWith(fullPathJestFormat + ' '));
            if (shouldInclude) {
                includedDescribes.add(fullPath);
                isInIncludedBlock = true;
                filteredLines.push(line);
                console.log(`[ExecutionEngine] [DEBUG] ✓ Including describe: "${fullPath}" (Jest: "${fullPathJestFormat}")`);
                console.log(`[ExecutionEngine] [DEBUG]   describeStack: [${describeStack.join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   blockStack: [${blockStack.map(b => `${b.type}:${b.name}@${b.braceDepth}`).join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   braceDepth: ${braceDepth} -> ${braceDepth + openBraces}`);
                console.log(`[ExecutionEngine] [DEBUG]   isInIncludedBlock: ${isInIncludedBlock}`);
            }
            else {
                // Skip this entire describe block
                console.log(`[ExecutionEngine] [DEBUG] ✗ Skipping describe: "${fullPath}" (Jest: "${fullPathJestFormat}")`);
                console.log(`[ExecutionEngine] [DEBUG]   No failing tests in this path`);
                let skipDepth = 1;
                let j = i + 1;
                let skippedLines = 0;
                while (j < lines.length && skipDepth > 0) {
                    const skipLine = lines[j];
                    const skipOpen = (skipLine.match(/{/g) || []).length;
                    const skipClose = (skipLine.match(/}/g) || []).length;
                    skipDepth += skipOpen - skipClose;
                    j++;
                    skippedLines++;
                }
                console.log(`[ExecutionEngine] [DEBUG]   Skipped ${skippedLines} lines (from ${i + 1} to ${j})`);
                i = j - 1;
                describeStack.pop();
                blockStack.pop();
                continue;
            }
        }
        else if (testMatch) {
            const testName = testMatch[2];
            const fullPath = describeStack.length > 0
                ? `${describeStack.join(' > ')} > ${testName}`
                : testName;
            const fullPathJestFormat = fullPath.replace(/\s*>\s*/g, ' ');
            // Track this test block with its opening brace depth (before we add openBraces)
            blockStack.push({ type: 'test', name: testName, braceDepth: braceDepth });
            // Check if this test is in the failing list
            const shouldInclude = normalizedNames.has(fullPathJestFormat) ||
                Array.from(normalizedNames).some(name => name === fullPath || name.endsWith(' ' + testName));
            if (shouldInclude) {
                isInIncludedBlock = true;
                filteredLines.push(line);
                console.log(`[ExecutionEngine] [DEBUG] ✓ Including failing test: "${fullPath}" (Jest: "${fullPathJestFormat}")`);
                console.log(`[ExecutionEngine] [DEBUG]   describeStack: [${describeStack.join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   blockStack: [${blockStack.map(b => `${b.type}:${b.name}@${b.braceDepth}`).join(', ')}]`);
                console.log(`[ExecutionEngine] [DEBUG]   braceDepth: ${braceDepth} -> ${braceDepth + openBraces}`);
                console.log(`[ExecutionEngine] [DEBUG]   isInIncludedBlock: ${isInIncludedBlock}`);
            }
            else {
                // Skip this test block, but check if we're still in an included describe
                const wasInIncludedBlock = isInIncludedBlock;
                if (describeStack.length > 0) {
                    const fullPath = describeStack.join(' > ');
                    const fullPathJestFormat = fullPath.replace(/\s*>\s*/g, ' ');
                    isInIncludedBlock = includedDescribes.has(fullPath) ||
                        includedDescribePaths.has(fullPathJestFormat) ||
                        Array.from(normalizedNames).some(name => name.startsWith(fullPathJestFormat + ' '));
                    console.log(`[ExecutionEngine] [DEBUG] ✗ Skipping passing test: "${fullPath}" (Jest: "${fullPathJestFormat}")`);
                    console.log(`[ExecutionEngine] [DEBUG]   Still in included describe: ${isInIncludedBlock} (was: ${wasInIncludedBlock})`);
                    console.log(`[ExecutionEngine] [DEBUG]   Parent describe: "${fullPath}"`);
                }
                else {
                    console.log(`[ExecutionEngine] [DEBUG] ✗ Skipping passing test: "${fullPath}" (no parent describe)`);
                    isInIncludedBlock = false;
                }
                let skipDepth = 1;
                let j = i + 1;
                let skippedLines = 0;
                while (j < lines.length && skipDepth > 0) {
                    const skipLine = lines[j];
                    const skipOpen = (skipLine.match(/{/g) || []).length;
                    const skipClose = (skipLine.match(/}/g) || []).length;
                    skipDepth += skipOpen - skipClose;
                    j++;
                    skippedLines++;
                }
                console.log(`[ExecutionEngine] [DEBUG]   Skipped ${skippedLines} lines (from ${i + 1} to ${j})`);
                i = j - 1;
                blockStack.pop();
                continue;
            }
        }
        else {
            // Regular line - include if we're in an included block
            if (isInIncludedBlock) {
                filteredLines.push(line);
                if (closeBraces > 0 || openBraces > 0) {
                    console.log(`[ExecutionEngine] [DEBUG] Including line ${i + 1} (braces: +${openBraces} -${closeBraces}, depth: ${previousBraceDepth} -> ${braceDepth})`);
                }
            }
            else if (closeBraces > 0 || openBraces > 0) {
                console.log(`[ExecutionEngine] [DEBUG] Skipping line ${i + 1} (braces: +${openBraces} -${closeBraces}, depth: ${previousBraceDepth} -> ${braceDepth}, not in included block)`);
            }
            // Check if we're closing a block (brace depth decreased)
            if (closeBraces > 0 && braceDepth < previousBraceDepth) {
                console.log(`[ExecutionEngine] [DEBUG] Closing block(s) at line ${i + 1}: braceDepth ${previousBraceDepth} -> ${braceDepth}`);
                // Check if we closed the top block on our stack
                // A block is closed when braceDepth is less than or equal to its opening depth
                if (blockStack.length > 0) {
                    const topBlock = blockStack[blockStack.length - 1];
                    console.log(`[ExecutionEngine] [DEBUG]   Top block: ${topBlock.type}:${topBlock.name}@${topBlock.braceDepth}, current depth: ${braceDepth}`);
                    // We've closed this block if current depth is less than or equal to its opening depth
                    if (braceDepth <= topBlock.braceDepth) {
                        const closedBlock = blockStack.pop();
                        console.log(`[ExecutionEngine] [DEBUG]   ✓ Closed ${closedBlock.type}: "${closedBlock.name}" (opened at depth ${closedBlock.braceDepth}, closed at depth ${braceDepth})`);
                        if (closedBlock.type === 'describe') {
                            // We closed a describe block - pop it from describeStack
                            const poppedDescribe = describeStack.pop();
                            console.log(`[ExecutionEngine] [DEBUG]   Popped describe "${poppedDescribe}" from stack`);
                            console.log(`[ExecutionEngine] [DEBUG]   Remaining describeStack: [${describeStack.join(', ')}]`);
                            console.log(`[ExecutionEngine] [DEBUG]   Remaining blockStack: [${blockStack.map(b => `${b.type}:${b.name}@${b.braceDepth}`).join(', ')}]`);
                            // Update isInIncludedBlock based on remaining describes
                            if (describeStack.length > 0) {
                                const fullPath = describeStack.join(' > ');
                                const fullPathJestFormat = fullPath.replace(/\s*>\s*/g, ' ');
                                const stillIncluded = includedDescribes.has(fullPath) ||
                                    includedDescribePaths.has(fullPathJestFormat) ||
                                    Array.from(normalizedNames).some(name => name.startsWith(fullPathJestFormat + ' '));
                                console.log(`[ExecutionEngine] [DEBUG]   Checking if still in included describe: "${fullPath}" (Jest: "${fullPathJestFormat}")`);
                                console.log(`[ExecutionEngine] [DEBUG]   Result: ${stillIncluded} (includedDescribes.has=${includedDescribes.has(fullPath)}, includedDescribePaths.has=${includedDescribePaths.has(fullPathJestFormat)})`);
                                isInIncludedBlock = stillIncluded;
                            }
                            else {
                                console.log(`[ExecutionEngine] [DEBUG]   No more describes in stack, setting isInIncludedBlock=false`);
                                isInIncludedBlock = false;
                            }
                        }
                        else {
                            // We closed a test or hook block - just update isInIncludedBlock if we're still in an included describe
                            console.log(`[ExecutionEngine] [DEBUG]   Closed ${closedBlock.type} block, checking if still in included describe`);
                            if (describeStack.length > 0) {
                                const fullPath = describeStack.join(' > ');
                                const fullPathJestFormat = fullPath.replace(/\s*>\s*/g, ' ');
                                const stillIncluded = includedDescribes.has(fullPath) ||
                                    includedDescribePaths.has(fullPathJestFormat) ||
                                    Array.from(normalizedNames).some(name => name.startsWith(fullPathJestFormat + ' '));
                                console.log(`[ExecutionEngine] [DEBUG]   Still in included describe: "${fullPath}" -> ${stillIncluded}`);
                                isInIncludedBlock = stillIncluded;
                            }
                            else {
                                console.log(`[ExecutionEngine] [DEBUG]   No describes in stack, setting isInIncludedBlock=false`);
                                isInIncludedBlock = false;
                            }
                        }
                        console.log(`[ExecutionEngine] [DEBUG]   Final isInIncludedBlock: ${isInIncludedBlock}`);
                    }
                    else {
                        console.log(`[ExecutionEngine] [DEBUG]   ✗ Not closing block yet (${braceDepth} > ${topBlock.braceDepth})`);
                    }
                }
                else {
                    console.log(`[ExecutionEngine] [DEBUG]   No blocks in stack to close`);
                }
            }
        }
    }
    const filteredCode = filteredLines.join('\n');
    console.log(`[ExecutionEngine] ================================================================================`);
    console.log(`[ExecutionEngine] FILTERING COMPLETE`);
    console.log(`[ExecutionEngine] ================================================================================`);
    console.log(`[ExecutionEngine] Original lines: ${lines.length}`);
    console.log(`[ExecutionEngine] Filtered lines: ${filteredLines.length}`);
    console.log(`[ExecutionEngine] Lines removed: ${lines.length - filteredLines.length} (${Math.round((1 - filteredLines.length / lines.length) * 100)}%)`);
    console.log(`[ExecutionEngine] Original code length: ${testCode.length} chars`);
    console.log(`[ExecutionEngine] Filtered code length: ${filteredCode.length} chars`);
    console.log(`[ExecutionEngine] Code reduction: ${testCode.length - filteredCode.length} chars (${Math.round((1 - filteredCode.length / testCode.length) * 100)}%)`);
    console.log(`[ExecutionEngine] Final describeStack: [${describeStack.join(', ')}]`);
    console.log(`[ExecutionEngine] Final blockStack: [${blockStack.map(b => `${b.type}:${b.name}@${b.braceDepth}`).join(', ')}]`);
    console.log(`[ExecutionEngine] Final braceDepth: ${braceDepth}`);
    console.log(`[ExecutionEngine] Final isInIncludedBlock: ${isInIncludedBlock}`);
    console.log(`[ExecutionEngine] Filtered code preview (first 1000 chars):\n${filteredCode.substring(0, 1000)}`);
    // Validation
    if (filteredCode.trim().length === 0) {
        console.warn('[ExecutionEngine] Filtering resulted in empty test code, returning original');
        console.warn(`[ExecutionEngine] [DEBUG] Why empty? filteredLines.length=${filteredLines.length}, lines.length=${lines.length}`);
        return testCode;
    }
    // Check if we have any test blocks
    const hasTestBlocks = /(test|it|describe)\s*\(['"`]/.test(filteredCode);
    if (!hasTestBlocks) {
        console.warn('[ExecutionEngine] Filtered code has no test blocks, returning original');
        return testCode;
    }
    // Count how many test blocks we kept
    const originalTestCount = (testCode.match(/(test|it)\s*\(['"`]/g) || []).length;
    const filteredTestCount = (filteredCode.match(/(test|it)\s*\(['"`]/g) || []).length;
    console.log(`[ExecutionEngine] ✓ Filtered test code: ${testCode.length} -> ${filteredCode.length} chars (${Math.round(filteredCode.length / testCode.length * 100)}% of original)`);
    console.log(`[ExecutionEngine] ✓ Test count: ${originalTestCount} -> ${filteredTestCount} tests (kept ${filteredTestCount}/${failingTestNames.length} failing tests)`);
    if (filteredTestCount !== failingTestNames.length) {
        console.warn(`[ExecutionEngine] ⚠️ Mismatch: Expected ${failingTestNames.length} failing tests, but filtered code has ${filteredTestCount} test blocks`);
    }
    return filteredCode;
}
// ============================================
// HELPER FUNCTIONS
// ============================================
/**
 * Create a unique temp directory
 */
async function createTempDirectory() {
    const tempBase = os.tmpdir();
    const dirName = `velric-test-${(0, uuid_1.v4)()}`;
    const tempDir = path.join(tempBase, dirName);
    await fs_1.promises.mkdir(tempDir, { recursive: true });
    return tempDir;
}
/**
 * Remove auto-executing code from module code
 * Auto-executing code (code that runs at module level) breaks Jest because
 * it executes when the module is required, before tests can run.
 */
function removeAutoExecutingCode(code) {
    // Find the module.exports statement
    const moduleExportMatch = code.match(/module\.exports\s*=\s*[^;]+;?/);
    if (!moduleExportMatch) {
        return code; // No module.exports found, return as-is
    }
    const exportIndex = moduleExportMatch.index;
    const beforeExport = code.substring(0, exportIndex);
    // Strategy: Find the last closing brace of a class/function definition,
    // then check if there's executable code between that and module.exports
    // Split into lines to find where the last class/function ends
    const lines = beforeExport.split('\n');
    let lastClassFunctionEndLine = -1;
    let braceDepth = 0;
    let inClassOrFunction = false;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Detect start of class or function
        if (/^\s*(class\s+\w+|function\s+\w+|const\s+\w+\s*=\s*(class|function|\([^)]*\)\s*=>))/.test(line)) {
            inClassOrFunction = true;
            braceDepth = 0;
        }
        if (inClassOrFunction) {
            // Count braces to find when class/function ends
            const openBraces = (line.match(/{/g) || []).length;
            const closeBraces = (line.match(/}/g) || []).length;
            braceDepth += openBraces - closeBraces;
            // When brace depth returns to 0, we've closed the class/function
            if (braceDepth === 0 && closeBraces > 0) {
                lastClassFunctionEndLine = i;
                inClassOrFunction = false;
            }
        }
    }
    // If we found where the last definition ends, check what comes after
    if (lastClassFunctionEndLine >= 0) {
        const codeAfterDefinition = lines.slice(lastClassFunctionEndLine + 1).join('\n');
        const trimmed = codeAfterDefinition.trim();
        // Check for auto-executing patterns
        const hasAutoExecuteComment = /\/\/\s*[Aa]uto[- ]?execute/i.test(trimmed);
        const hasInstantiation = /(?:const|let|var)\s+\w+\s*=\s*new\s+\w+\(/.test(trimmed);
        const hasMethodCalls = /\w+\.\w+\([^)]*\)/.test(trimmed);
        if (hasAutoExecuteComment || (hasInstantiation && hasMethodCalls)) {
            // Remove everything between the last definition and module.exports
            const beforeDefinition = lines.slice(0, lastClassFunctionEndLine + 1).join('\n');
            const exportStatement = code.substring(exportIndex);
            const cleaned = beforeDefinition.trim() + '\n\n' + exportStatement;
            console.log(`[ExecutionEngine] Removing auto-executing code before module.exports (${trimmed.length} chars removed)`);
            return cleaned;
        }
    }
    // Fallback: Look for "Auto-execute" comment anywhere before module.exports
    const autoExecuteCommentMatch = beforeExport.match(/\/\/\s*[Aa]uto[- ]?execute[^\n]*/);
    if (autoExecuteCommentMatch) {
        // Find everything from the comment to module.exports and remove it
        const commentIndex = autoExecuteCommentMatch.index;
        const beforeComment = beforeExport.substring(0, commentIndex).trim();
        const exportStatement = code.substring(exportIndex);
        const cleaned = beforeComment + '\n\n' + exportStatement;
        console.log(`[ExecutionEngine] Removing auto-executing code (found "Auto-execute" comment)`);
        return cleaned;
    }
    return code;
}
/**
 * Write code and test files to temp directory
 */
async function writeTestFiles(tempDir, code, codeFilename, testCode, testFilename) {
    // Ensure filenames don't have path traversal
    const safeCodeFilename = path.basename(codeFilename);
    const safeTestFilename = path.basename(testFilename);
    // Detect language from file extension
    const isPython = safeCodeFilename.endsWith('.py') || safeTestFilename.endsWith('.py');
    // Remove auto-executing code that would break Jest (JavaScript only)
    const cleanedCode = isPython ? code : removeAutoExecutingCode(code);
    // Debug logging
    console.log(`[ExecutionEngine] Writing test file: ${safeTestFilename}`);
    console.log(`[ExecutionEngine] Test code length: ${testCode.length} chars`);
    console.log(`[ExecutionEngine] Test code preview (first 200 chars): ${testCode.substring(0, 200)}...`);
    // Update test code to import from the correct file (JavaScript only)
    const updatedTestCode = isPython ? testCode : updateTestImports(testCode, safeCodeFilename);
    const codeFilePath = path.join(tempDir, safeCodeFilename);
    const testFilePath = path.join(tempDir, safeTestFilename);
    console.log(`[ExecutionEngine] Writing code file to: ${codeFilePath}`);
    console.log(`[ExecutionEngine] Writing test file to: ${testFilePath}`);
    await Promise.all([
        fs_1.promises.writeFile(codeFilePath, cleanedCode),
        fs_1.promises.writeFile(testFilePath, updatedTestCode),
    ]);
    // Verify files were written successfully
    const codeFileStats = await fs_1.promises.stat(codeFilePath);
    const testFileStats = await fs_1.promises.stat(testFilePath);
    console.log(`[ExecutionEngine] ✓ Code file written: ${safeCodeFilename} (${codeFileStats.size} bytes)`);
    console.log(`[ExecutionEngine] ✓ Test file written: ${safeTestFilename} (${testFileStats.size} bytes)`);
    // Log test file contents for debugging
    const testFileContent = await fs_1.promises.readFile(testFilePath, 'utf-8');
    console.log(`[ExecutionEngine] Test file contents (first 500 chars):\n${testFileContent.substring(0, 500)}`);
}
/**
 * Update test imports to point to the local code file
 */
function updateTestImports(testCode, codeFilename) {
    // Remove extension for require/import
    const moduleName = codeFilename.replace(/\.(js|ts)$/, '');
    // Replace common import patterns
    let updated = testCode;
    // Handle: const X = require('./something')
    updated = updated.replace(/require\s*\(\s*['"]\.\/[^'"]+['"]\s*\)/g, `require('./${moduleName}')`);
    // Handle: import X from './something'
    updated = updated.replace(/from\s+['"]\.\/[^'"]+['"]/g, `from './${moduleName}'`);
    return updated;
}
/**
 * Run a command with timeout
 */
async function runCommand(command, args, cwd, timeout) {
    return new Promise((resolve) => {
        let stdout = '';
        let stderr = '';
        let killed = false;
        const proc = (0, child_process_1.spawn)(command, args, {
            cwd,
            shell: true,
            env: {
                ...process.env,
                NODE_OPTIONS: '--max-old-space-size=256', // Limit memory
            },
        });
        // Set timeout
        const timeoutId = setTimeout(() => {
            killed = true;
            proc.kill('SIGKILL');
        }, timeout);
        proc.stdout?.on('data', (data) => {
            stdout += data.toString();
        });
        proc.stderr?.on('data', (data) => {
            stderr += data.toString();
        });
        proc.on('close', (code) => {
            clearTimeout(timeoutId);
            resolve({
                success: !killed && (code === 0 || code === null),
                stdout,
                stderr: killed ? stderr + '\nProcess killed due to timeout' : stderr,
            });
        });
        proc.on('error', (err) => {
            clearTimeout(timeoutId);
            resolve({
                success: false,
                stdout,
                stderr: stderr + '\n' + err.message,
            });
        });
    });
}
/**
 * Parse Jest JSON results
 */
async function parseJestResults(tempDir, cmdResult) {
    try {
        // Try to read Jest JSON output
        const resultsPath = path.join(tempDir, 'results.json');
        // Check if results.json exists
        let resultsJson;
        try {
            resultsJson = await fs_1.promises.readFile(resultsPath, 'utf-8');
            console.log(`[ExecutionEngine] ✓ Found results.json (${resultsJson.length} chars)`);
        }
        catch (error) {
            console.warn(`[ExecutionEngine] ⚠️ results.json not found at ${resultsPath}`);
            console.warn(`[ExecutionEngine] This usually means Jest failed before completing test execution.`);
            console.warn(`[ExecutionEngine] Checking if file exists...`);
            // List files in temp directory to help debug
            try {
                const files = await fs_1.promises.readdir(tempDir);
                console.warn(`[ExecutionEngine] Files in temp directory: ${files.join(', ')}`);
            }
            catch (e) {
                console.warn(`[ExecutionEngine] Could not list temp directory files`);
            }
            console.log(`[ExecutionEngine] Falling back to stdout/stderr parsing`);
            console.log(`[ExecutionEngine] Full stderr (first 2000 chars):\n${cmdResult.stderr.substring(0, 2000)}`);
            console.log(`[ExecutionEngine] Full stdout (first 2000 chars):\n${cmdResult.stdout.substring(0, 2000)}`);
            return parseJestOutputFallback(cmdResult);
        }
        const jestResults = JSON.parse(resultsJson);
        console.log(`[ExecutionEngine] Jest JSON parsed. testResults array length: ${jestResults.testResults?.length || 0}`);
        const testResults = [];
        let passedTests = 0;
        let failedTests = 0;
        // Parse test results from Jest JSON format
        for (const testFile of jestResults.testResults || []) {
            console.log(`[ExecutionEngine] Processing test file: ${testFile.name || 'unknown'}`);
            console.log(`[ExecutionEngine]   assertionResults length: ${testFile.assertionResults?.length || 0}`);
            for (const assertion of testFile.assertionResults || []) {
                const status = assertion.status === 'passed' ? 'passed' : 'failed';
                testResults.push({
                    name: assertion.fullName || assertion.title,
                    status,
                    duration: assertion.duration || 0,
                    errorMessage: assertion.failureMessages?.join('\n'),
                });
                if (status === 'passed') {
                    passedTests++;
                }
                else {
                    failedTests++;
                }
            }
        }
        const totalTests = passedTests + failedTests;
        // Fix 0 tests bug: treat 0 tests as failure
        if (totalTests === 0) {
            console.error(`[ExecutionEngine] ❌ Found 0 tests in Jest results!`);
            console.error(`[ExecutionEngine] Jest JSON structure:`, JSON.stringify(jestResults, null, 2).substring(0, 1000));
            // Check if testResults array is empty or if files were skipped
            if (jestResults.testResults && jestResults.testResults.length === 0) {
                console.error(`[ExecutionEngine] testResults array is empty - Jest found no test files`);
            }
            else if (jestResults.testResults) {
                for (const testFile of jestResults.testResults) {
                    if (testFile.status === 'skipped') {
                        console.error(`[ExecutionEngine] Test file was skipped: ${testFile.name}`);
                    }
                    if (testFile.message) {
                        console.error(`[ExecutionEngine] Test file message: ${testFile.message}`);
                    }
                }
            }
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                error: 'No tests found or executed. Test file may be empty or Jest could not find test files.',
            };
        }
        // Fix passed logic: tests must exist and all must pass
        const passed = totalTests > 0 && failedTests === 0 && passedTests > 0;
        return {
            success: true,
            passed,
            totalTests,
            passedTests,
            failedTests,
            testResults,
        };
    }
    catch (error) {
        // If JSON parsing fails, try to parse from stdout/stderr
        console.error(`[ExecutionEngine] Failed to parse JSON results: ${error.message}`);
        console.log('[ExecutionEngine] Falling back to output parsing');
        console.log(`[ExecutionEngine] Full stdout:\n${cmdResult.stdout}`);
        console.log(`[ExecutionEngine] Full stderr:\n${cmdResult.stderr}`);
        return parseJestOutputFallback(cmdResult);
    }
}
/**
 * Fallback parser for Jest output when JSON is unavailable
 */
function parseJestOutputFallback(cmdResult) {
    console.log(`[ExecutionEngine] Using fallback parser (JSON not available)`);
    const output = cmdResult.stdout + cmdResult.stderr;
    console.log(`[ExecutionEngine] Combined output length: ${output.length} chars`);
    // Try to extract test counts from Jest output
    // Pattern: "Tests: X failed, Y passed, Z total"
    const testsMatch = output.match(/Tests:\s*(?:(\d+)\s*failed,?\s*)?(?:(\d+)\s*passed,?\s*)?(\d+)\s*total/i);
    if (testsMatch) {
        console.log(`[ExecutionEngine] Found test counts in output: ${testsMatch[0]}`);
    }
    else {
        console.warn(`[ExecutionEngine] Could not find test count pattern in output`);
    }
    if (testsMatch) {
        const failedTests = parseInt(testsMatch[1] || '0', 10);
        const passedTests = parseInt(testsMatch[2] || '0', 10);
        const totalTests = parseInt(testsMatch[3], 10);
        // Fix 0 tests bug: treat 0 tests as failure
        if (totalTests === 0) {
            return {
                success: false,
                passed: false,
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                testResults: [],
                error: 'No tests found or executed',
            };
        }
        return {
            success: true,
            passed: totalTests > 0 && failedTests === 0 && passedTests > 0,
            totalTests,
            passedTests,
            failedTests,
            testResults: [], // Can't extract individual results without JSON
        };
    }
    // Check for common failure patterns
    const hasFailed = output.includes('FAIL') || output.includes('failed');
    const hasPassed = output.includes('PASS') || output.includes('passed');
    // Check if Jest found no tests
    const noTestsFound = output.includes('No tests found') ||
        output.includes('No tests found, exiting') ||
        (output.includes('Tests:') && output.match(/Tests:\s*0\s*(?:passed|failed|total)/i));
    console.log(`[ExecutionEngine] Fallback parsing: hasFailed=${hasFailed}, hasPassed=${hasPassed}, noTestsFound=${noTestsFound}`);
    // If no tests found, treat as failure
    if (noTestsFound || (!hasPassed && !hasFailed)) {
        console.error(`[ExecutionEngine] ❌ Fallback parser: No tests found or could not determine results`);
        if (noTestsFound) {
            console.error(`[ExecutionEngine] Output contains "No tests found" message`);
        }
        else {
            console.error(`[ExecutionEngine] No clear PASS/FAIL indicators in output`);
        }
        return {
            success: false,
            passed: false,
            totalTests: 0,
            passedTests: 0,
            failedTests: 0,
            testResults: [],
            error: noTestsFound ? 'No tests found or executed' : 'Could not determine test results',
        };
    }
    return {
        success: hasPassed || hasFailed, // At least tests ran
        passed: !hasFailed && hasPassed,
        totalTests: 0, // Can't determine exact count from fallback parsing
        passedTests: 0,
        failedTests: 0,
        testResults: [],
    };
}
/**
 * Cleanup temp directory
 */
async function cleanupTempDirectory(tempDir) {
    try {
        await fs_1.promises.rm(tempDir, { recursive: true, force: true });
        console.log(`[ExecutionEngine] Cleaned up: ${tempDir}`);
    }
    catch (error) {
        console.error(`[ExecutionEngine] Failed to cleanup ${tempDir}:`, error);
    }
}
/**
 * Truncate output if too long
 */
function truncateOutput(output) {
    if (output.length > MAX_OUTPUT_LENGTH) {
        return output.substring(0, MAX_OUTPUT_LENGTH) + '\n... (output truncated)';
    }
    return output;
}
/**
 * Extract the primary error from test output
 * Used for tracking what error appeared during submission
 *
 * @param output - Combined stdout/stderr from test execution
 * @returns The primary error line, or null if none found
 */
function extractPrimaryError(output) {
    const lines = output.split('\n');
    // Look for common error patterns
    const errorLine = lines.find(line => {
        const trimmed = line.trim();
        return (/Error:|Exception:|FAIL|✕|at /.test(trimmed) &&
            trimmed.length > 0 &&
            trimmed.length < 500 // Avoid massive stack traces
        );
    });
    return errorLine?.trim() || null;
}
