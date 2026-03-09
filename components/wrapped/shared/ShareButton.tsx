"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Share2, Twitter } from "lucide-react";
import { toPng } from "html-to-image";

interface ShareButtonProps {
  slideRef?: React.RefObject<HTMLDivElement | null>;
  slideTitle: string;
}

export function ShareButton({ slideRef, slideTitle }: ShareButtonProps) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  const captureSlide = async (): Promise<Blob | null> => {
    if (!slideRef?.current) {
      console.error('[CAPTURE] No slide ref available');
      return null;
    }

    // Directly capture the passed ref (the motion.div with slide content)
    const slideElement = slideRef.current;

    try {
      // Hide UI elements during capture
      const shareButtons = document.querySelectorAll('[data-share-button]');
      const shareMenus = document.querySelectorAll('[data-share-menu]');
      const navigationHints = document.querySelectorAll('.absolute.bottom-4');
      const closeButtons = document.querySelectorAll('.absolute.top-4.right-4');

      [...shareButtons, ...shareMenus, ...navigationHints, ...closeButtons].forEach((element) => {
        (element as HTMLElement).style.visibility = 'hidden';
      });

      // Wait for elements to hide and animations to complete
      await new Promise(resolve => setTimeout(resolve, 2500));

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Capture the parent container directly (includes ProgressBar)
      const parentContainer = slideElement.parentElement?.parentElement as HTMLElement;

      const dataUrl = await toPng(parentContainer, {
        width: viewportWidth,
        height: viewportHeight,
        pixelRatio: 2,
        cacheBust: true,
        quality: 1.0,
        // Let fonts embed properly - no skipFonts
      });

      // Convert data URL to blob
      const response = await fetch(dataUrl);
      const blob = await response.blob();

      return blob;
    } catch (error) {
      console.error('[CAPTURE] Error capturing slide:', error);
      return null;
    } finally {
      // Restore hidden elements
      const shareButtons = document.querySelectorAll('[data-share-button]');
      const shareMenus = document.querySelectorAll('[data-share-menu]');
      const navigationHints = document.querySelectorAll('.absolute.bottom-4');
      const closeButtons = document.querySelectorAll('.absolute.top-4.right-4');

      [...shareButtons, ...shareMenus, ...navigationHints, ...closeButtons].forEach((element) => {
        (element as HTMLElement).style.visibility = '';
      });
    }
  };

  const downloadImage = (blob: Blob, filename: string) => {
    try {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up after a delay to ensure download starts
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 100);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error("ShareButton: Error downloading image:", error);
      }
      alert("Failed to download image. Please try again.");
    }
  };

  const handleDownload = async () => {
    setIsCapturing(true);
    closeMenu();

    try {
      const blob = await captureSlide();

      if (!blob) {
        console.error('[DOWNLOAD] Capture failed: blob is null');
        alert("Unable to capture slide. Please ensure the slide is fully loaded and try again.");
        setIsCapturing(false);
        return;
      }

      if (blob.size === 0) {
        console.error('[DOWNLOAD] Capture failed: blob size is 0');
        alert("Captured image is empty. Please try again.");
        setIsCapturing(false);
        return;
      }

      console.log(`[DOWNLOAD] Successfully captured ${blob.size} bytes`);

      // Generate filename: velric-wrapped-{year}-{slideTitle}.png
      const year = new Date().getFullYear();
      const filename = `velric-wrapped-${year}-${slideTitle}.png`;

      downloadImage(blob, filename);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error occurred";
      console.error('[DOWNLOAD] Error in handleDownload:', error);
      alert(`Failed to download: ${errorMsg}. Please try again.`);
    } finally {
      setTimeout(() => {
        setIsCapturing(false);
      }, 1000);
    }
  };

  const handleShareToX = async () => {
    console.log('[SHARE TO X] 🚀 Starting share to X process...');
    setIsCapturing(true);
    closeMenu();

    try {
      console.log('[SHARE TO X] 📸 Capturing slide...');
      const blob = await captureSlide();

      if (!blob) {
        console.error('[SHARE TO X] ❌ Capture failed: blob is null');
        alert("Unable to capture slide. Please try again.");
        setIsCapturing(false);
        return;
      }

      console.log(`[SHARE TO X] ✅ Successfully captured ${blob.size} bytes (${(blob.size / 1024).toFixed(2)} KB)`);

      // Generate filename
      const year = new Date().getFullYear();
      const filename = `velric-wrapped-${year}-${slideTitle}.png`;
      console.log(`[SHARE TO X] 📝 Filename: ${filename}`);

      // Try Web Share API first (works on iOS 15+, Android, mobile browsers)
      console.log('[SHARE TO X] 🔍 Checking Web Share API availability...');
      console.log(`[SHARE TO X] navigator.share available: ${!!navigator.share}`);
      console.log(`[SHARE TO X] navigator.canShare available: ${!!navigator.canShare}`);

      if (navigator.share) {
        console.log('[SHARE TO X] ✅ Web Share API is available');
        try {
          const file = new File([blob], filename, { type: 'image/png' });
          const shareData = {
            title: `My Velric Wrapped ${year}`,
            text: `Check out my Velric Wrapped ${year}! 🎉 #VelricWrapped`,
            files: [file]
          };

          console.log('[SHARE TO X] 📦 Share data prepared:', {
            title: shareData.title,
            text: shareData.text,
            fileSize: file.size,
            fileName: file.name,
            fileType: file.type
          });

          // Check if we can share files
          if (navigator.canShare && navigator.canShare(shareData)) {
            console.log('[SHARE TO X] ✅ Device can share files! Opening native share sheet...');
            await navigator.share(shareData);
            console.log('[SHARE TO X] 🎉 Successfully shared via Web Share API');
            return; // Success!
          } else {
            console.log('[SHARE TO X] ⚠️ Device cannot share files (navigator.canShare returned false)');
          }
        } catch (error) {
          // User cancelled or share failed, fall through to fallback
          if (error instanceof Error && error.name === 'AbortError') {
            console.log('[SHARE TO X] ℹ️ User cancelled share sheet');
          } else {
            console.error('[SHARE TO X] ❌ Web Share API error:', error);
          }
        }
      } else {
        console.log('[SHARE TO X] ⚠️ Web Share API not available on this browser');
      }

      // Fallback: Download + Twitter Intent
      console.log('[SHARE TO X] 🔄 Using fallback method: download + Twitter Intent');
      console.log('[SHARE TO X] ⬇️ Downloading image...');
      downloadImage(blob, filename);
      console.log('[SHARE TO X] ✅ Image download triggered');

      // Open Twitter with pre-filled text
      const twitterText = encodeURIComponent(
        `Check out my Velric Wrapped ${year}! 🎉 #VelricWrapped\n\n(Image downloaded - attach it to your tweet!)`
      );
      const twitterUrl = `https://twitter.com/intent/tweet?text=${twitterText}`;
      console.log('[SHARE TO X] 🐦 Opening Twitter Intent URL:', twitterUrl);
      window.open(twitterUrl, '_blank', 'width=550,height=420');
      console.log('[SHARE TO X] ✅ Twitter window opened');

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error occurred";
      console.error('[SHARE TO X] ❌ Error in handleShareToX:', error);
      alert(`Unable to share: ${errorMsg}. Please try downloading instead.`);
    } finally {
      console.log('[SHARE TO X] 🏁 Share process complete, resetting capture state...');
      setTimeout(() => {
        setIsCapturing(false);
        console.log('[SHARE TO X] ✅ Capture state reset');
      }, 1000);
    }
  };

  // Click outside handler to close menu
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-share-button]')) {
        closeMenu();
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isMenuOpen]);

  return (
    <div
      className="relative"
      data-share-button
    >
      {/* Share Menu Dropdown */}
      <AnimatePresence>
        {isMenuOpen && !isCapturing && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-full mb-2 flex flex-col gap-2 min-w-[200px]"
            data-share-menu
          >
            {/* Download Option */}
            <motion.button
              onClick={(e) => {
                e.stopPropagation();
                handleDownload();
              }}
              className="flex items-center gap-3 px-4 py-2.5 bg-purple-600/80 backdrop-blur-md border border-purple-400/30 rounded-2xl text-white font-semibold uppercase text-[10px] tracking-wide shadow-[0_0_20px_rgba(168,85,247,0.3)] transition-all duration-300 hover:shadow-[0_0_30px_rgba(168,85,247,0.5)]"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Download size={16} strokeWidth={2.5} />
              <span>Download PNG</span>
            </motion.button>

            {/* Share to X Option */}
            <motion.button
              onClick={(e) => {
                e.stopPropagation();
                handleShareToX();
              }}
              className="flex items-center gap-3 px-4 py-2.5 bg-purple-600/80 backdrop-blur-md border border-purple-400/30 rounded-2xl text-white font-semibold uppercase text-[10px] tracking-wide shadow-[0_0_20px_rgba(168,85,247,0.3)] transition-all duration-300 hover:shadow-[0_0_30px_rgba(168,85,247,0.5)]"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Twitter size={16} strokeWidth={2.5} />
              <span>Share to X</span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Share Button */}
      <motion.button
        onClick={(e) => {
          e.stopPropagation();
          if (!isCapturing) {
            toggleMenu();
          }
        }}
        disabled={isCapturing}
        className="flex items-center gap-2 px-6 py-3 bg-purple-600/80 backdrop-blur-md border border-purple-400/30 rounded-full text-white font-black uppercase text-[10px] tracking-widest shadow-[0_0_20px_rgba(168,85,247,0.3)] transition-all duration-300 hover:shadow-[0_0_30px_rgba(168,85,247,0.5)] disabled:opacity-50 disabled:cursor-not-allowed"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        {isCapturing ? (
          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <Share2 size={16} strokeWidth={3} />
        )}
        <span>{isCapturing ? "CAPTURING..." : "SHARE"}</span>
      </motion.button>
    </div>
  );
}
