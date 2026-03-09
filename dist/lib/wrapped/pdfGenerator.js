"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadAllSlidesAsPDF = downloadAllSlidesAsPDF;
const html_to_image_1 = require("html-to-image");
const jspdf_1 = __importDefault(require("jspdf"));
// Slide names for metadata
const SLIDE_NAMES = [
    'intro',
    'numbers',
    'mission',
    'influence',
    'rhythm',
    'journey',
    'archetype',
    'finale',
];
/**
 * Captures a single slide as an image
 * @param container - The slide container element
 * @param slideIndex - Index of the current slide
 * @returns Image data URL
 */
async function captureSingleSlide(container, slideIndex) {
    // Hide UI elements during capture
    const shareButtons = document.querySelectorAll('[data-share-button]');
    const shareMenus = document.querySelectorAll('[data-share-menu]');
    const navigationHints = document.querySelectorAll('.absolute.bottom-4');
    const closeButtons = document.querySelectorAll('.absolute.top-4.right-4');
    const elementsToHide = [
        ...shareButtons,
        ...shareMenus,
        ...navigationHints,
        ...closeButtons,
    ];
    // Hide elements
    elementsToHide.forEach((element) => {
        element.style.visibility = 'hidden';
    });
    try {
        // Wait for elements to hide and animations to complete
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        // Capture the slide
        const dataUrl = await (0, html_to_image_1.toPng)(container, {
            width: viewportWidth,
            height: viewportHeight,
            pixelRatio: 2,
            cacheBust: true,
            quality: 1.0,
        });
        return dataUrl;
    }
    finally {
        // Restore hidden elements
        elementsToHide.forEach((element) => {
            element.style.visibility = '';
        });
    }
}
/**
 * Captures all slides sequentially by navigating through them
 * @param currentSlideIndex - Current slide index (to restore after capture)
 * @param goToSlide - Navigation function from store
 * @param totalSlides - Total number of slides
 * @param onProgress - Progress callback (current, total)
 * @returns Array of captured slide images
 */
async function captureAllSlides(currentSlideIndex, goToSlide, totalSlides, onProgress) {
    const captures = [];
    // Show loading overlay to hide navigation transitions
    const overlay = document.createElement('div');
    overlay.id = 'pdf-capture-overlay';
    overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.8);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(10px);
  `;
    const message = document.createElement('div');
    message.style.cssText = `
    color: white;
    font-size: 24px;
    font-weight: bold;
    text-align: center;
    padding: 20px;
  `;
    message.textContent = 'Generating PDF...';
    overlay.appendChild(message);
    document.body.appendChild(overlay);
    try {
        for (let i = 0; i < totalSlides; i++) {
            console.log(`[PDF] Capturing slide ${i + 1}/${totalSlides}: ${SLIDE_NAMES[i]}`);
            // Update overlay message
            message.textContent = `Generating PDF... ${i + 1}/${totalSlides}`;
            // Navigate to slide i
            goToSlide(i);
            // Wait for navigation animation and render
            await new Promise((resolve) => setTimeout(resolve, 1000));
            // Get the slide container
            const container = document.querySelector('[data-slide-container]');
            if (!container) {
                console.error(`[PDF] Could not find slide container for slide ${i}`);
                continue;
            }
            // Find the parent container that includes the progress bar
            const parentContainer = container.parentElement?.parentElement;
            if (!parentContainer) {
                console.error(`[PDF] Could not find parent container for slide ${i}`);
                continue;
            }
            // Capture the slide
            const dataUrl = await captureSingleSlide(parentContainer, i);
            captures.push({
                title: SLIDE_NAMES[i],
                imageDataUrl: dataUrl,
                index: i,
            });
            // Call progress callback
            onProgress?.(i + 1, totalSlides);
            console.log(`[PDF] Successfully captured slide ${i + 1}/${totalSlides}`);
        }
        // Restore original slide
        goToSlide(currentSlideIndex);
        await new Promise((resolve) => setTimeout(resolve, 500));
        return captures;
    }
    finally {
        // Remove overlay
        document.body.removeChild(overlay);
    }
}
/**
 * Generates a PDF from captured slides
 * @param slides - Array of captured slide images
 * @returns PDF blob
 */
function generatePDFFromSlides(slides) {
    console.log('[PDF] Generating PDF from captured slides...');
    // Get viewport dimensions for PDF page size
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    // Calculate PDF dimensions in mm (jsPDF uses mm by default)
    // Landscape orientation to match 16:9 slides
    const aspectRatio = viewportWidth / viewportHeight;
    // Use A4 landscape as base (297mm x 210mm)
    let pdfWidth = 297;
    let pdfHeight = 210;
    // Adjust to match viewport aspect ratio
    if (aspectRatio > pdfWidth / pdfHeight) {
        // Viewport is wider - adjust height
        pdfHeight = pdfWidth / aspectRatio;
    }
    else {
        // Viewport is taller - adjust width
        pdfWidth = pdfHeight * aspectRatio;
    }
    // Create PDF document
    const pdf = new jspdf_1.default({
        orientation: 'landscape',
        unit: 'mm',
        format: [pdfWidth, pdfHeight],
    });
    // Add each slide as a page
    slides.forEach((slide, index) => {
        if (index > 0) {
            pdf.addPage();
        }
        // Add image to page (full-bleed)
        pdf.addImage(slide.imageDataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
        console.log(`[PDF] Added slide ${index + 1} to PDF: ${slide.title}`);
    });
    // Generate blob
    const blob = pdf.output('blob');
    console.log(`[PDF] PDF generated successfully: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);
    return blob;
}
/**
 * Downloads a blob as a file
 * @param blob - The blob to download
 * @param filename - The filename
 */
function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Clean up after a delay
    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 100);
}
/**
 * Main entry point - captures all slides and generates PDF
 * @param currentSlideIndex - Current slide index
 * @param goToSlide - Navigation function from store
 * @param totalSlides - Total number of slides
 * @param onProgress - Progress callback
 */
async function downloadAllSlidesAsPDF(currentSlideIndex, goToSlide, totalSlides, onProgress) {
    console.log('[PDF] Starting PDF generation process...');
    try {
        // Capture all slides
        const captures = await captureAllSlides(currentSlideIndex, goToSlide, totalSlides, onProgress);
        if (captures.length === 0) {
            throw new Error('No slides were captured');
        }
        console.log(`[PDF] Captured ${captures.length} slides`);
        // Generate PDF
        const pdfBlob = generatePDFFromSlides(captures);
        // Download PDF
        const year = new Date().getFullYear();
        const filename = `velric-wrapped-${year}.pdf`;
        downloadBlob(pdfBlob, filename);
        console.log(`[PDF] PDF downloaded successfully: ${filename}`);
    }
    catch (error) {
        console.error('[PDF] Error generating PDF:', error);
        throw error;
    }
}
