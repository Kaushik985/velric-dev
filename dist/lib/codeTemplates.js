"use strict";
// Language-aware code templates for the Technical Interview IDE
// These templates help candidates start faster with proper structure
Object.defineProperty(exports, "__esModule", { value: true });
exports.MONACO_LANGUAGE_MAP = exports.CODE_TEMPLATES = void 0;
exports.getCodeTemplate = getCodeTemplate;
exports.getMonacoLanguage = getMonacoLanguage;
exports.detectLanguageFromFilename = detectLanguageFromFilename;
exports.CODE_TEMPLATES = {
    python: `def solve(input_data):
    """
    Your solution here.

    Args:
        input_data: The input to process

    Returns:
        The result of your computation
    """
    # Write your code here
    pass


if __name__ == "__main__":
    # Example usage
    result = solve("")
    print(result)
`,
    javascript: `/**
 * Your solution here.
 * @param {string} inputData - The input to process
 * @returns {*} The result of your computation
 */
function solve(inputData) {
    // Write your code here
    return null;
}

// Example usage
const input = "";
console.log(solve(input));
`,
    typescript: `/**
 * Your solution here.
 * @param inputData - The input to process
 * @returns The result of your computation
 */
function solve(inputData: string): unknown {
    // Write your code here
    return null;
}

// Example usage
const input = "";
console.log(solve(input));
`,
    java: `import java.util.*;

public class Solution {
    /**
     * Your solution here.
     * @param inputData The input to process
     * @return The result of your computation
     */
    public static Object solve(String inputData) {
        // Write your code here
        return null;
    }

    public static void main(String[] args) {
        // Example usage
        Scanner scanner = new Scanner(System.in);
        String input = scanner.hasNextLine() ? scanner.nextLine() : "";
        System.out.println(solve(input));
        scanner.close();
    }
}
`,
    cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

/**
 * Your solution here.
 * @param inputData The input to process
 * @return The result of your computation
 */
string solve(const string& inputData) {
    // Write your code here
    return "";
}

int main() {
    // Example usage
    string input;
    getline(cin, input);
    cout << solve(input) << endl;
    return 0;
}
`,
    c: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/**
 * Your solution here.
 * @param inputData The input to process
 * @return The result of your computation
 */
char* solve(const char* inputData) {
    // Write your code here
    return "";
}

int main() {
    // Example usage
    char input[1024];
    if (fgets(input, sizeof(input), stdin)) {
        input[strcspn(input, "\\n")] = 0; // Remove newline
    }
    printf("%s\\n", solve(input));
    return 0;
}
`,
    go: `package main

import (
	"bufio"
	"fmt"
	"os"
)

// solve processes the input and returns the result.
// Your solution here.
func solve(inputData string) interface{} {
	// Write your code here
	return nil
}

func main() {
	// Example usage
	scanner := bufio.NewScanner(os.Stdin)
	var input string
	if scanner.Scan() {
		input = scanner.Text()
	}
	fmt.Println(solve(input))
}
`,
    rust: `use std::io::{self, BufRead};

/// Your solution here.
///
/// # Arguments
/// * \`input_data\` - The input to process
///
/// # Returns
/// The result of your computation
fn solve(input_data: &str) -> String {
    // Write your code here
    String::new()
}

fn main() {
    // Example usage
    let stdin = io::stdin();
    let input = stdin.lock().lines().next()
        .unwrap_or(Ok(String::new()))
        .unwrap_or_default();
    println!("{}", solve(&input));
}
`,
    csharp: `using System;

class Solution
{
    /// <summary>
    /// Your solution here.
    /// </summary>
    /// <param name="inputData">The input to process</param>
    /// <returns>The result of your computation</returns>
    static object Solve(string inputData)
    {
        // Write your code here
        return null;
    }

    static void Main(string[] args)
    {
        // Example usage
        string input = Console.ReadLine() ?? "";
        Console.WriteLine(Solve(input));
    }
}
`,
    php: `<?php
/**
 * Your solution here.
 *
 * @param string $inputData The input to process
 * @return mixed The result of your computation
 */
function solve($inputData) {
    // Write your code here
    return null;
}

// Example usage
$input = trim(fgets(STDIN) ?: "");
echo solve($input) . PHP_EOL;
`,
    ruby: `# Your solution here.
#
# @param input_data [String] The input to process
# @return [Object] The result of your computation
def solve(input_data)
  # Write your code here
  nil
end

# Example usage
input = gets&.chomp || ""
puts solve(input)
`,
    swift: `import Foundation

/// Your solution here.
/// - Parameter inputData: The input to process
/// - Returns: The result of your computation
func solve(_ inputData: String) -> Any {
    // Write your code here
    return ""
}

// Example usage
let input = readLine() ?? ""
print(solve(input))
`,
};
// Monaco editor language IDs mapping
exports.MONACO_LANGUAGE_MAP = {
    python: 'python',
    javascript: 'javascript',
    typescript: 'typescript',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    go: 'go',
    rust: 'rust',
    csharp: 'csharp',
    php: 'php',
    ruby: 'ruby',
    swift: 'swift',
    sql: 'sql',
};
// File extension to language mapping
const FILE_EXTENSION_TO_LANGUAGE = {
    '.py': 'python',
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.java': 'java',
    '.cpp': 'cpp',
    '.cc': 'cpp',
    '.cxx': 'cpp',
    '.c': 'c',
    '.go': 'go',
    '.rs': 'rust',
    '.cs': 'csharp',
    '.php': 'php',
    '.rb': 'ruby',
    '.swift': 'swift',
    '.sql': 'sql',
};
// Get template for a language, with fallback
function getCodeTemplate(language) {
    return exports.CODE_TEMPLATES[language] || exports.CODE_TEMPLATES.python;
}
// Get Monaco language ID from language name
function getMonacoLanguage(language) {
    return exports.MONACO_LANGUAGE_MAP[language] || 'plaintext';
}
// Detect language from filename extension
function detectLanguageFromFilename(filename) {
    if (!filename)
        return 'plaintext';
    // Get file extension (handle cases like "file.py" or ".py")
    const ext = filename.includes('.')
        ? filename.substring(filename.lastIndexOf('.'))
        : '';
    const language = FILE_EXTENSION_TO_LANGUAGE[ext.toLowerCase()];
    return language ? getMonacoLanguage(language) : 'plaintext';
}
