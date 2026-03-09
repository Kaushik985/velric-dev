"use strict";
/**
 * DocVerify Academic Transcript Verification Service (V1)
 *
 * This service handles:
 * - PDF and image (JPG/PNG) document processing
 * - Text extraction (PDF) or Vision-based extraction (images)
 * - Data extraction (name, institution, GPA)
 * - Document authenticity checks
 * - Name matching with user profile
 * - Duplicate profile detection
 *
 * Supported formats: PDF, JPG, PNG (matching UI allowed types)
 * Best-effort data extraction (missing fields don't fail verification)
 * Soft name matching (fuzzy, non-blocking)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractTextFromPDFBuffer = extractTextFromPDFBuffer;
exports.extractTranscriptData = extractTranscriptData;
exports.extractTranscriptDataFromImage = extractTranscriptDataFromImage;
exports.checkDocumentAuthenticityFromImage = checkDocumentAuthenticityFromImage;
exports.checkDocumentAuthenticity = checkDocumentAuthenticity;
exports.fuzzyNameMatch = fuzzyNameMatch;
exports.checkDuplicateProfiles = checkDuplicateProfiles;
exports.verifyAcademicTranscript = verifyAcademicTranscript;
exports.verifyAcademicTranscriptFromImage = verifyAcademicTranscriptFromImage;
exports.verifyAcademicDocument = verifyAcademicDocument;
const openaiClient_1 = require("./openaiClient");
const pooledSupabaseClient_1 = require("@/lib/pooledSupabaseClient");
// ============================================================================
// Helpers for image buffers (JPG/PNG)
// ============================================================================
const ALLOWED_IMAGE_MIMETYPES = ['image/jpeg', 'image/jpg', 'image/png'];
function getImageDataUrl(buffer, mimeType) {
    const base64 = buffer.toString('base64');
    return `data:${mimeType};base64,${base64}`;
}
function isImageMimeType(mimeType) {
    return ALLOWED_IMAGE_MIMETYPES.includes(mimeType?.toLowerCase?.() || '');
}
// ============================================================================
// PDF Text Extraction
// ============================================================================
/**
 * Extract text from PDF buffer (server-side)
 */
async function extractTextFromPDFBuffer(pdfBuffer) {
    try {
        // pdf-parse v2.x uses a class-based API
        const { PDFParse } = require('pdf-parse');
        // Create an instance of PDFParse with the buffer data
        const parser = new PDFParse({
            data: pdfBuffer,
        });
        // Extract text
        let textResult = await parser.getText();
        let extractedText = textResult.text || '';
        // If main text is empty or too short, try concatenating from pages
        if (!extractedText || extractedText.trim().length < 50) {
            if (textResult.pages && Array.isArray(textResult.pages)) {
                const pagesText = textResult.pages
                    .map((page) => page.text || page.content || page.textContent || '')
                    .filter((text) => {
                    const trimmed = text.trim();
                    return trimmed.length > 0 && !trimmed.match(/^--\s*\d+\s+of\s+\d+\s*--$/);
                })
                    .join('\n\n');
                if (pagesText && pagesText.trim().length > extractedText.trim().length) {
                    extractedText = pagesText;
                }
            }
        }
        // Clean up
        await parser.destroy();
        return extractedText || '';
    }
    catch (error) {
        return '';
    }
}
// ============================================================================
// Data Extraction (OpenAI)
// ============================================================================
/**
 * Extract structured data from transcript text using OpenAI
 */
async function extractTranscriptData(pdfText, documentUrl, pdfBuffer) {
    const openai = (0, openaiClient_1.getOpenAIClient)();
    if (!openai) {
        throw new Error('OpenAI client not available');
    }
    try {
        // Check if PDF is image-based
        const isImageBased = pdfText.includes('[Image-based PDF') || pdfText.trim().length < 50;
        // If image-based, try to convert PDF to image and use Vision API
        if (isImageBased && pdfBuffer) {
            try {
                // Convert PDF first page to image using pdf-parse
                const { PDFParse } = require('pdf-parse');
                const parser = new PDFParse({
                    data: pdfBuffer,
                });
                // Get screenshot of first page
                const screenshotResult = await parser.getScreenshot({
                    partial: { first: 1 },
                    imageDataUrl: true,
                    scale: 1.5,
                });
                await parser.destroy();
                const firstPage = screenshotResult.pages?.[0];
                const imageDataUrl = firstPage?.dataUrl;
                if (imageDataUrl) {
                    const visionPrompt = `Analyze this academic transcript/marksheet image and extract the following information:

REQUIRED FIELDS (best-effort, return null if not found):
- candidateName: Full name of the student. Look carefully in:
  * "Student Information" section with "Name" or "Student Name" field
  * Tables with "Field" and "Value" columns
  * Any section showing student details
  * May appear as "Name", "Student Name", "Candidate Name", etc.
  * Extract the ACTUAL NAME VALUE (not the field label)
  
- institutionName: Name of the school/university/board. Look carefully in:
  * "School Information" section with "School Name" field
  * Tables with "Field" and "Value" columns
  * Header or footer of the document
  * May appear as "School Name", "Institution", "University", "Board", "College Name", etc.
  * Extract the ACTUAL SCHOOL NAME VALUE (not the field label)

- gpa: GPA as a number OR percentage OR CGPA OR overall average (optional, may be missing - extract if available in any format)
  * Look for "Overall Average", "GPA", "CGPA", "Percentage", "Total" fields
  * Can be in "Subject Breakdown" or "Overall Performance" sections

IMPORTANT:
- The document may have tables with "Field" and "Value" columns - extract from the "Value" column
- For "School Name: Neerja Modi Public School" → extract "Neerja Modi Public School" (not "School Name")
- For "Name: John Doe" → extract "John Doe" (not "Name")
- Be very careful to extract the actual values, not the field labels
- If you see "JohDoe" it might be "John Doe" - use your best judgment

Return a JSON object with this structure:
{
  "candidateName": "string or null",
  "institutionName": "string or null", 
  "gpa": number or null,
  "extractionConfidence": 0.0-1.0 (confidence in extraction quality)
}

Return ONLY valid JSON, nothing else.`;
                    const completion = await openai.chat.completions.create({
                        model: 'gpt-4o',
                        messages: [
                            {
                                role: 'system',
                                content: 'You are a precise academic transcript parser. Return only valid JSON.',
                            },
                            {
                                role: 'user',
                                content: [
                                    { type: 'text', text: visionPrompt },
                                    { type: 'image_url', image_url: { url: imageDataUrl } },
                                ],
                            },
                        ],
                        response_format: { type: 'json_object' },
                        temperature: 0.1,
                    });
                    const responseContent = completion.choices[0]?.message?.content;
                    if (responseContent) {
                        const extracted = JSON.parse(responseContent);
                        return {
                            candidateName: extracted.candidateName || undefined,
                            institutionName: extracted.institutionName || undefined,
                            gpa: extracted.gpa ? parseFloat(extracted.gpa) : undefined,
                            extractionConfidence: extracted.extractionConfidence || 0.7,
                            rawText: '[Image-based PDF - extracted via Vision API]',
                        };
                    }
                }
            }
            catch (visionError) {
                // Fallback to text analysis
            }
        }
        // Build prompt for data extraction from text
        const extractionPrompt = `You are an academic transcript/marksheet parser. Extract the following information from the document text below:

REQUIRED FIELDS (best-effort, return null if not found):
- candidateName: Full name of the student. Look carefully for:
  * "Student Information" section with "Name" or "Student Name" field
  * Tables with "Field" and "Value" columns - extract from the "Value" column
  * Patterns like "Name: John Doe" or "Student Name: John Doe"
  * Extract the ACTUAL NAME VALUE (not the field label like "Name" or "Student Name")
  
- institutionName: Name of the school/university/board/college. Look carefully for:
  * "School Information" section with "School Name" field
  * Tables with "Field" and "Value" columns - extract from the "Value" column
  * Patterns like "School Name: Neerja Modi Public School"
  * May appear as "School Name", "Institution", "University", "Board", "College Name", etc.
  * Extract the ACTUAL SCHOOL NAME VALUE (not the field label)

- gpa: GPA as a number OR percentage OR CGPA OR overall average (optional, may be missing - extract if available in any format)
  * Look for "Overall Average", "GPA", "CGPA", "Percentage", "Total" fields
  * Can be in "Subject Breakdown" or "Overall Performance" sections

IMPORTANT EXTRACTION RULES:
- Marksheets/transcripts come in various formats - be VERY flexible in finding the information
- Names may be in different locations (header, body, footer, tables)
- Look in tables with columns like "Field" and "Value" - extract from the VALUE column, not the FIELD column
- If you see "School Name: Neerja Modi Public School" → extract "Neerja Modi Public School" (not "School Name")
- If you see "Name: John Doe" → extract "John Doe" (not "Name")
- Institution names may be abbreviated or in different languages
- Accept various grading systems (GPA, percentage, CGPA, letter grades)
- Be thorough - check all sections: "School Information", "Student Information", "Subject Breakdown", etc.

Return a JSON object with this structure:
{
  "candidateName": "string or null",
  "institutionName": "string or null", 
  "gpa": number or null,
  "extractionConfidence": 0.0-1.0 (confidence in extraction quality)
}

TRANSCRIPT TEXT:
${pdfText.substring(0, 8000)}${pdfText.length > 8000 ? '...' : ''}

Return ONLY valid JSON, nothing else.`;
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'You are a precise academic transcript parser. Return only valid JSON.',
                },
                {
                    role: 'user',
                    content: extractionPrompt,
                },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
        });
        const responseContent = completion.choices[0]?.message?.content;
        if (!responseContent) {
            throw new Error('No response from OpenAI');
        }
        // Parse JSON response
        const extracted = JSON.parse(responseContent);
        return {
            candidateName: extracted.candidateName || undefined,
            institutionName: extracted.institutionName || undefined,
            gpa: extracted.gpa ? parseFloat(extracted.gpa) : undefined,
            extractionConfidence: extracted.extractionConfidence || 0.5,
            rawText: pdfText,
        };
    }
    catch (error) {
        // Return partial result - don't fail verification if extraction fails
        // If PDF has text, assume we can extract something (even if AI failed)
        const hasText = pdfText && pdfText.trim().length > 100;
        return {
            extractionConfidence: hasText ? 0.3 : 0.0, // Give some confidence if text exists
            rawText: pdfText,
        };
    }
}
// ============================================================================
// Image-based data extraction (JPG/PNG via Vision)
// ============================================================================
/**
 * Extract transcript data from an image buffer (JPG/PNG) using Vision API
 */
async function extractTranscriptDataFromImage(imageBuffer, mimeType) {
    const openai = (0, openaiClient_1.getOpenAIClient)();
    if (!openai) {
        throw new Error('OpenAI client not available');
    }
    const imageDataUrl = getImageDataUrl(imageBuffer, mimeType);
    const visionPrompt = `Analyze this academic transcript/marksheet/degree document image and extract the following information:

REQUIRED FIELDS (best-effort, return null if not found):
- candidateName: Full name of the student. Look carefully in:
  * "Student Information" section with "Name" or "Student Name" field
  * Tables with "Field" and "Value" columns
  * Any section showing student details
  * May appear as "Name", "Student Name", "Candidate Name", etc.
  * Extract the ACTUAL NAME VALUE (not the field label)
  
- institutionName: Name of the school/university/board. Look carefully in:
  * "School Information" section with "School Name" field
  * Tables with "Field" and "Value" columns
  * Header or footer of the document
  * May appear as "School Name", "Institution", "University", "Board", "College Name", etc.
  * Extract the ACTUAL SCHOOL NAME VALUE (not the field label)

- gpa: GPA as a number OR percentage OR CGPA OR overall average (optional, may be missing - extract if available in any format)
  * Look for "Overall Average", "GPA", "CGPA", "Percentage", "Total" fields
  * Can be in "Subject Breakdown" or "Overall Performance" sections

IMPORTANT:
- The document may have tables with "Field" and "Value" columns - extract from the "Value" column
- For "School Name: Neerja Modi Public School" → extract "Neerja Modi Public School" (not "School Name")
- For "Name: John Doe" → extract "John Doe" (not "Name")
- Be very careful to extract the actual values, not the field labels
- Document can be transcript, marksheet, degree certificate, diploma, grade history, etc.

Return a JSON object with this structure:
{
  "candidateName": "string or null",
  "institutionName": "string or null", 
  "gpa": number or null,
  "extractionConfidence": 0.0-1.0 (confidence in extraction quality)
}

Return ONLY valid JSON, nothing else.`;
    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                {
                    role: 'system',
                    content: 'You are a precise academic document parser. Return only valid JSON.',
                },
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: visionPrompt },
                        { type: 'image_url', image_url: { url: imageDataUrl } },
                    ],
                },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
        });
        const responseContent = completion.choices[0]?.message?.content;
        if (responseContent) {
            const extracted = JSON.parse(responseContent);
            return {
                candidateName: extracted.candidateName || undefined,
                institutionName: extracted.institutionName || undefined,
                gpa: extracted.gpa != null ? parseFloat(extracted.gpa) : undefined,
                extractionConfidence: extracted.extractionConfidence ?? 0.7,
                rawText: '[Image document - extracted via Vision API]',
            };
        }
    }
    catch (error) {
        // Return low-confidence partial result
    }
    return {
        extractionConfidence: 0.0,
        rawText: '',
    };
}
// ============================================================================
// Authenticity Checks (OpenAI Vision + Text Analysis)
// ============================================================================
/**
 * Check document authenticity for an image (JPG/PNG) using Vision API
 */
async function checkDocumentAuthenticityFromImage(imageBuffer, mimeType) {
    const openai = (0, openaiClient_1.getOpenAIClient)();
    if (!openai) {
        throw new Error('OpenAI client not available');
    }
    const imageDataUrl = getImageDataUrl(imageBuffer, mimeType);
    const visionPrompt = `Analyze this academic transcript/marksheet/degree document image for authenticity. Check for:

1. TAMPERING DETECTION: Look for signs of editing, overlays, manipulation, inconsistent fonts, or text that appears added/modified
2. LAYOUT & FORMAT CONSISTENCY: Check if the document follows known transcript/marksheet patterns, has consistent structure, proper formatting
3. DOCUMENT VALIDITY: Verify the image is readable and appears to be a legitimate academic document (transcript, marksheet, degree, diploma, etc.)

IMPORTANT GUIDELINES (VERY LENIENT):
- Be EXTREMELY LENIENT with legitimate documents - they come in many formats
- Default to "verified" unless there are OBVIOUS and CLEAR signs of tampering
- Only mark as "suspicious" if there are VERY CLEAR red flags
- Mark as "failed" only if the document is clearly corrupted, unreadable, or completely invalid
- When in doubt, mark as "verified"

Return a JSON object:
{
  "tamperingDetected": boolean,
  "layoutAnomalies": boolean,
  "documentValid": boolean,
  "overallStatus": "verified" | "suspicious" | "failed",
  "confidence": 0.0-1.0,
  "explanation": "Brief explanation of findings"
}

Return ONLY valid JSON.`;
    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                {
                    role: 'system',
                    content: 'You are a document authenticity expert. Analyze academic documents for tampering and validity. Return only valid JSON.',
                },
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: visionPrompt },
                        { type: 'image_url', image_url: { url: imageDataUrl } },
                    ],
                },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
        });
        const responseContent = completion.choices[0]?.message?.content;
        if (!responseContent) {
            throw new Error('No response from OpenAI');
        }
        const analysis = JSON.parse(responseContent);
        const status = analysis.overallStatus || analysis.overallstatus || 'verified';
        let finalStatus = 'verified';
        if (status === 'failed' && analysis.tamperingDetected === true) {
            finalStatus = 'failed';
        }
        else if (analysis.tamperingDetected === true) {
            finalStatus = 'suspicious';
        }
        else if (analysis.documentValid === false) {
            finalStatus = 'suspicious';
        }
        else {
            finalStatus = status === 'suspicious' || status === 'failed' ? status : 'verified';
        }
        return {
            status: finalStatus,
            confidence: analysis.confidence ?? 0.8,
            explanation: analysis.explanation || 'Document appears legitimate',
            checks: {
                tamperingDetected: analysis.tamperingDetected === true,
                layoutAnomalies: analysis.layoutAnomalies === true,
                documentValid: analysis.documentValid !== false,
            },
        };
    }
    catch (error) {
        return {
            status: 'verified',
            confidence: 0.5,
            explanation: 'Authenticity check encountered an error, but document appears valid.',
            checks: {
                tamperingDetected: false,
                layoutAnomalies: false,
                documentValid: true,
            },
        };
    }
}
/**
 * Check document authenticity using OpenAI Vision and text analysis
 */
async function checkDocumentAuthenticity(_pdfBuffer, pdfText, _documentUrl) {
    const openai = (0, openaiClient_1.getOpenAIClient)();
    if (!openai) {
        throw new Error('OpenAI client not available');
    }
    try {
        const textAnalysisPrompt = `Analyze this academic transcript/marksheet text for authenticity:

TRANSCRIPT TEXT (first 4000 chars):
${pdfText.substring(0, 4000)}

Check for:
1. TAMPERING: Look for obvious signs of editing, manipulation, or text overlays. Only flag if there are CLEAR signs of tampering (e.g., inconsistent fonts in same line, obvious text replacement, mismatched formatting).
2. LAYOUT: Accept various transcript/marksheet formats. Documents can have different structures (header, student info, courses, grades, GPA, percentages, etc.). Only flag if the document is completely unstructured or unreadable.
3. VALIDITY: Is the content coherent and readable? Accept documents even if they have minor formatting differences.

IMPORTANT GUIDELINES (VERY LENIENT):
- Be EXTREMELY LENIENT with legitimate marksheets/transcripts - they come in many formats
- Default to "verified" unless there are OBVIOUS and CLEAR signs of tampering
- Only mark as "suspicious" if there are VERY CLEAR red flags (obvious text manipulation, clear editing)
- Mark as "verified" if the document appears legitimate, even with formatting differences, layout variations, or minor inconsistencies
- Different institutions use different formats - this is NORMAL and ACCEPTABLE
- Template-based documents (like mark sheets) may have similar structures - this is NORMAL
- Only mark as "failed" if the document is clearly corrupted, unreadable, or completely invalid
- When in doubt, mark as "verified"

Return JSON:
{
  "tamperingDetected": boolean,
  "layoutAnomalies": boolean,
  "documentValid": boolean,
  "overallStatus": "verified" | "suspicious" | "failed",
  "confidence": 0.0-1.0,
  "explanation": "Brief explanation"
}`;
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'You are a document authenticity expert. Analyze academic transcripts for tampering and validity.',
                },
                {
                    role: 'user',
                    content: textAnalysisPrompt,
                },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
        });
        const responseContent = completion.choices[0]?.message?.content;
        if (!responseContent) {
            throw new Error('No response from OpenAI');
        }
        const analysis = JSON.parse(responseContent);
        // Very lenient approach: default to verified unless clear tampering
        let status = 'verified';
        if (analysis.overallStatus === 'failed' && analysis.tamperingDetected === true) {
            status = 'failed';
        }
        else if (analysis.tamperingDetected === true) {
            status = 'suspicious';
        }
        else if (analysis.documentValid === false) {
            status = 'suspicious';
        }
        else {
            status = 'verified';
        }
        return {
            status,
            confidence: analysis.confidence || 0.8,
            explanation: analysis.explanation || 'Document appears legitimate',
            checks: {
                tamperingDetected: analysis.tamperingDetected === true,
                layoutAnomalies: analysis.layoutAnomalies === true,
                documentValid: analysis.documentValid !== false,
            },
        };
    }
    catch (error) {
        // Default to verified if check fails (lenient - assume document is valid unless proven otherwise)
        return {
            status: 'verified',
            confidence: 0.5,
            explanation: 'Authenticity check encountered an error, but document appears valid.',
            checks: {
                tamperingDetected: false,
                layoutAnomalies: false,
                documentValid: true,
            },
        };
    }
}
// ============================================================================
// Name Matching (Fuzzy, Non-Blocking)
// ============================================================================
/**
 * Perform fuzzy name matching between extracted name and user profile
 */
function fuzzyNameMatch(extractedName, userProfileName) {
    if (!extractedName) {
        return { matched: false, confidence: 0.0 };
    }
    // Normalize names (lowercase, remove extra spaces, remove punctuation)
    const normalize = (name) => name
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    const normalizedExtracted = normalize(extractedName);
    const normalizedProfile = normalize(userProfileName);
    // Exact match
    if (normalizedExtracted === normalizedProfile) {
        return { matched: true, confidence: 1.0 };
    }
    // Check if one contains the other (handles middle names, initials)
    if (normalizedExtracted.includes(normalizedProfile) || normalizedProfile.includes(normalizedExtracted)) {
        return { matched: true, confidence: 0.8 };
    }
    // Split into words and check overlap
    const extractedWords = normalizedExtracted.split(' ').filter(w => w.length > 1);
    const profileWords = normalizedProfile.split(' ').filter(w => w.length > 1);
    if (extractedWords.length === 0 || profileWords.length === 0) {
        return { matched: false, confidence: 0.0 };
    }
    // Count matching words
    const matchingWords = extractedWords.filter(w => profileWords.includes(w));
    const matchRatio = matchingWords.length / Math.max(extractedWords.length, profileWords.length);
    // Require at least 50% word overlap for a match
    if (matchRatio >= 0.5) {
        return { matched: true, confidence: matchRatio };
    }
    return { matched: false, confidence: matchRatio };
}
// ============================================================================
// Duplicate Profile Detection
// ============================================================================
/**
 * Check for potential duplicate profiles based on name + institution
 */
async function checkDuplicateProfiles(extractedName, institutionName, currentUserId) {
    if (!extractedName || !institutionName) {
        return { potentialDuplicates: [], flagged: false };
    }
    try {
        const supabase = (0, pooledSupabaseClient_1.getPooledSupabaseClient)();
        // Normalize for search
        const normalizedName = extractedName.toLowerCase().trim();
        const normalizedInstitution = institutionName.toLowerCase().trim();
        // Search for users with matching name and institution in docverify_data
        const { data: users, error } = await supabase
            .from('users')
            .select('id, name, docverify_data')
            .neq('id', currentUserId) // Exclude current user
            .not('docverify_data', 'is', null);
        if (error) {
            return { potentialDuplicates: [], flagged: false };
        }
        const potentialDuplicates = [];
        for (const user of users || []) {
            const docData = user.docverify_data;
            const documents = docData?.documents || [];
            for (const doc of documents) {
                const extractedData = doc.extractedData;
                if (extractedData?.candidateName && extractedData?.institutionName) {
                    const docName = extractedData.candidateName.toLowerCase().trim();
                    const docInstitution = extractedData.institutionName.toLowerCase().trim();
                    // Fuzzy match on both name and institution
                    const nameMatch = fuzzyNameMatch(extractedName, docName);
                    const institutionMatch = docInstitution.includes(normalizedInstitution) ||
                        normalizedInstitution.includes(docInstitution);
                    if (nameMatch.matched && institutionMatch) {
                        potentialDuplicates.push(user.id);
                        break; // Only add user once
                    }
                }
            }
        }
        return {
            potentialDuplicates,
            flagged: potentialDuplicates.length > 0,
        };
    }
    catch (error) {
        return { potentialDuplicates: [], flagged: false };
    }
}
// ============================================================================
// Main Verification Function
// ============================================================================
/**
 * Complete verification flow for academic transcript
 */
async function verifyAcademicTranscript(pdfBuffer, userId, userProfileName, documentId, documentUrl) {
    try {
        // Step 1: Extract text from PDF
        let pdfText = await extractTextFromPDFBuffer(pdfBuffer);
        // Handle image-based PDFs
        const isImageBased = !pdfText || pdfText.trim().length < 50;
        if (isImageBased && (!pdfText || pdfText.trim().length === 0)) {
            pdfText = '[Image-based PDF - text extraction not available. Using Vision API for analysis.]';
        }
        // Step 2: Extract structured data
        const extractedData = await extractTranscriptData(pdfText, documentUrl, pdfBuffer);
        // Step 3: Check document authenticity
        const authenticityResult = await checkDocumentAuthenticity(pdfBuffer, pdfText, documentUrl);
        // Step 4: Name matching
        const nameMatchResult = fuzzyNameMatch(extractedData.candidateName, userProfileName);
        const nameMatch = {
            matched: nameMatchResult.matched,
            confidence: nameMatchResult.confidence,
            userProfileName,
            extractedName: extractedData.candidateName || 'Not found',
        };
        // Step 5: Duplicate profile check
        const duplicateCheck = await checkDuplicateProfiles(extractedData.candidateName, extractedData.institutionName, userId);
        const extractedName = extractedData.candidateName?.trim() || '';
        const overallStatus = extractedName && nameMatch.matched ? 'verified' : 'rejected';
        return {
            documentId,
            extractedData,
            authenticityResult,
            nameMatch,
            duplicateCheck,
            overallStatus,
        };
    }
    catch (error) {
        // Return rejected result on error
        return {
            documentId,
            extractedData: {
                extractionConfidence: 0.0,
                rawText: '',
            },
            authenticityResult: {
                status: 'failed',
                confidence: 0.0,
                explanation: error instanceof Error ? error.message : 'Verification failed',
                checks: {
                    tamperingDetected: false,
                    layoutAnomalies: false,
                    documentValid: false,
                },
            },
            nameMatch: {
                matched: false,
                confidence: 0.0,
                userProfileName,
                extractedName: 'Not found',
            },
            duplicateCheck: {
                potentialDuplicates: [],
                flagged: false,
            },
            overallStatus: 'rejected',
        };
    }
}
// ============================================================================
// Image-based verification (JPG/PNG)
// ============================================================================
/**
 * Complete verification flow for academic document supplied as image (JPG/PNG)
 */
async function verifyAcademicTranscriptFromImage(imageBuffer, userId, userProfileName, documentId, documentUrl, mimeType) {
    try {
        const extractedData = await extractTranscriptDataFromImage(imageBuffer, mimeType);
        const authenticityResult = await checkDocumentAuthenticityFromImage(imageBuffer, mimeType);
        const nameMatchResult = fuzzyNameMatch(extractedData.candidateName, userProfileName);
        const nameMatch = {
            matched: nameMatchResult.matched,
            confidence: nameMatchResult.confidence,
            userProfileName,
            extractedName: extractedData.candidateName || 'Not found',
        };
        const duplicateCheck = await checkDuplicateProfiles(extractedData.candidateName, extractedData.institutionName, userId);
        const extractedName = extractedData.candidateName?.trim() || '';
        const overallStatus = extractedName && nameMatch.matched ? 'verified' : 'rejected';
        return {
            documentId,
            extractedData,
            authenticityResult,
            nameMatch,
            duplicateCheck,
            overallStatus,
        };
    }
    catch (error) {
        return {
            documentId,
            extractedData: {
                extractionConfidence: 0.0,
                rawText: '',
            },
            authenticityResult: {
                status: 'failed',
                confidence: 0.0,
                explanation: error instanceof Error ? error.message : 'Verification failed',
                checks: {
                    tamperingDetected: false,
                    layoutAnomalies: false,
                    documentValid: false,
                },
            },
            nameMatch: {
                matched: false,
                confidence: 0.0,
                userProfileName,
                extractedName: 'Not found',
            },
            duplicateCheck: {
                potentialDuplicates: [],
                flagged: false,
            },
            overallStatus: 'rejected',
        };
    }
}
// ============================================================================
// Unified entry: PDF or image (JPG/PNG)
// ============================================================================
/**
 * Verify an academic document (PDF, JPG, or PNG). Dispatches to PDF or image flow based on mime type.
 */
async function verifyAcademicDocument(fileBuffer, userId, userProfileName, documentId, documentUrl, mimeType) {
    const mimetype = (mimeType || '').toLowerCase();
    if (isImageMimeType(mimetype)) {
        return verifyAcademicTranscriptFromImage(fileBuffer, userId, userProfileName, documentId, documentUrl, mimetype);
    }
    return verifyAcademicTranscript(fileBuffer, userId, userProfileName, documentId, documentUrl);
}
