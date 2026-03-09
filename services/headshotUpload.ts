import { supabase } from "../lib/supabaseClient";
import { AppError, ValidationError } from "../utils/surveyValidation";

/**
 * Upload headshot image to Supabase Storage
 */
export async function uploadHeadshotFile(
  file: File,
  onProgress?: (progress: number) => void
): Promise<{
  success: boolean;
  filename: string;
  url: string;
  size: number;
  type: string;
  uploadedAt: string;
}> {
  try {
    const maxSize = 5 * 1024 * 1024; // 5MB for images
    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];

    // Validate file object
    if (!file || !(file instanceof File)) {
      throw new ValidationError("Invalid file object");
    }

    if (file.size > maxSize)
      throw new ValidationError("Image too large (max 5MB)");
    if (!allowedTypes.includes(file.type))
      throw new ValidationError("Only PNG, JPG, JPEG, and WebP images are allowed");

    // Sanitize filename - remove special characters and spaces that could cause upload issues
    const sanitizedName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_')
      .toLowerCase();
    
    const fileName = `headshot_${Date.now()}_${sanitizedName}`;
    
    console.log("[uploadHeadshotFile] Starting upload:", {
      originalName: file.name,
      sanitizedName,
      fileName,
      fileSize: file.size,
      fileType: file.type
    });

    // Convert file to blob for better compatibility
    const fileBlob = file.slice(0, file.size, file.type);
    
    // Upload to Supabase Storage
    const uploadPromise = supabase.storage
      .from("portfolio_uploads")
      .upload(fileName, fileBlob, {
        upsert: false,
        contentType: file.type,
        cacheControl: '3600',
      });

    // Create a timeout promise
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Upload timeout after 30 seconds")), 30000)
    );

    const { data, error } = await Promise.race([uploadPromise, timeoutPromise]) as any;

    if (error) {
      console.error("[uploadHeadshotFile] Supabase error:", {
        message: error.message,
        statusCode: error.statusCode,
        error: error
      });
      throw new AppError(`Upload failed: ${error.message || 'Unknown error'}. Please try again or contact support if the issue persists.`);
    }

    console.log("[uploadHeadshotFile] Upload successful, fetching public URL");

    const { data: urlData } = supabase.storage
      .from("portfolio_uploads")
      .getPublicUrl(fileName);

    console.log("[uploadHeadshotFile] Public URL:", urlData.publicUrl);

    if (onProgress) {
      onProgress(100);
    }

    return {
      success: true,
      filename: file.name,
      url: urlData.publicUrl,
      size: file.size,
      type: file.type,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error: any) {
    console.error("[uploadHeadshotFile] Upload error:", {
      message: error.message,
      name: error.name,
      stack: error.stack,
      error: error
    });
    
    // Provide more specific error messages
    if (error instanceof ValidationError) {
      throw error;
    }
    
    if (error.message?.includes('timeout')) {
      throw new AppError("Upload timed out. Please check your internet connection and try again.");
    }
    
    if (error.message?.includes('format') || error.message?.includes('invalid')) {
      throw new AppError("File format error. Please ensure your image is a valid PNG, JPG, or WebP file.");
    }
    
    throw new AppError(error.message || "Failed to upload headshot. Please try again.");
  }
}

/**
 * Validate headshot file before upload
 */
export function validateHeadshotFile(file: File): string | null {
  const maxSize = 5 * 1024 * 1024; // 5MB
  const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

  if (!file) {
    return "Please select a file";
  }

  if (file.size > maxSize) {
    return "File is too large. Maximum size is 5MB";
  }

  if (!allowedTypes.includes(file.type)) {
    return "Invalid file type. Only PNG, JPG, JPEG, and WebP images are allowed";
  }

  return null;
}

