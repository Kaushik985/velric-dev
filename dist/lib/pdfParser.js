"use strict";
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
exports.extractTextFromPDF = extractTextFromPDF;
exports.extractTextFromPDFWithProgress = extractTextFromPDFWithProgress;
const pdfjsLib = __importStar(require("pdfjs-dist"));
// Set the worker source - required for pdfjs-dist to work
// The worker handles parsing in a separate thread
// Use local worker to avoid CSP issues with blob workers from external CDNs
if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
}
/**
 * Extract text from a PDF file on the client-side
 * This avoids sending the entire PDF to the server, reducing bandwidth and deployment size
 *
 * @param file - The PDF File object from user input
 * @returns Promise<string> - The extracted text from the PDF
 * @throws Error if PDF parsing fails
 */
async function extractTextFromPDF(file) {
    // Convert file to ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    // Load the PDF document
    const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
    const pdf = await loadingTask.promise;
    let fullText = "";
    // Extract text from each page
    for (let i = 1; i <= pdf.numPages; i++) {
        try {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            // Join all text items on the page and sanitize
            const text = content.items
                .map((item) => {
                const str = "str" in item ? item.str : "";
                // Remove null characters and control characters that can cause database errors
                return str.replace(/\u0000/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');
            })
                .join(" ");
            fullText += text + "\n";
        }
        catch (pageError) {
            console.warn(`Failed to extract text from page ${i}:`, pageError);
            // Continue with next page instead of failing entirely
        }
    }
    if (!fullText.trim()) {
        throw new Error("No text could be extracted from the PDF. The PDF may be image-based or corrupted.");
    }
    return fullText;
}
/**
 * Extract text from a PDF with progress callback
 * Useful for providing user feedback during processing
 *
 * @param file - The PDF File object
 * @param onProgress - Callback function to report progress (0-100)
 * @returns Promise<string> - The extracted text
 */
async function extractTextFromPDFWithProgress(file, onProgress) {
    // Convert file to ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    // Load the PDF document
    const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
    const pdf = await loadingTask.promise;
    let fullText = "";
    const totalPages = pdf.numPages;
    // Extract text from each page
    for (let i = 1; i <= totalPages; i++) {
        try {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            // Join all text items on the page and sanitize
            const text = content.items
                .map((item) => {
                const str = "str" in item ? item.str : "";
                // Remove null characters and control characters that can cause database errors
                return str.replace(/\u0000/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');
            })
                .join(" ");
            fullText += text + "\n";
            // Report progress
            if (onProgress) {
                const progress = Math.round((i / totalPages) * 100);
                onProgress(progress);
            }
        }
        catch (pageError) {
            console.warn(`Failed to extract text from page ${i}:`, pageError);
            // Continue with next page
        }
    }
    if (!fullText.trim()) {
        throw new Error("No text could be extracted from the PDF. The PDF may be image-based or corrupted.");
    }
    return fullText;
}
