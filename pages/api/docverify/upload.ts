import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import formidable from 'formidable';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const supabase = getPooledSupabaseClient();

// Disable body parser for file uploads
export const config = {
  api: {
    bodyParser: false,
  },
};

interface UploadResponse {
  success: boolean;
      data?: {
        documentId: string;
        filename: string;
        status: 'verified' | 'rejected';
        url?: string;
    verificationResult?: {
      overallStatus: string;
      nameMatch: boolean;
    } | null;
  };
  error?: string;
}

/**
 * POST /api/docverify/upload
 * Uploads a document for verification
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<UploadResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    // Verify user exists in users table (required for foreign key constraint)
    const { data: userExists, error: userCheckError } = await supabase
      .from('users')
      .select('id')
      .eq('id', user.id)
      .single();

    if (userCheckError || !userExists) {
      return res.status(400).json({
        success: false,
        error: 'Your account is not properly set up. Please complete your profile setup before uploading documents.'
      });
    }

    // Parse form data
    const form = formidable({
      maxFileSize: 10 * 1024 * 1024, // 10MB
      keepExtensions: true,
      multiples: false,
    });

    // Parse the form
    const [fields, files] = await form.parse(req);
    const fileArray = Array.isArray(files.file) ? files.file : files.file ? [files.file] : [];

    if (fileArray.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No file provided'
      });
    }

    const uploadedFile = fileArray[0];
    const documentType = Array.isArray(fields.documentType) 
      ? fields.documentType[0] 
      : (fields.documentType as string | undefined) || 'academic';

    // Allow PDF, JPG, PNG for all document types (matching UI)
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (uploadedFile.mimetype && !allowedTypes.includes(uploadedFile.mimetype)) {
      if (fs.existsSync(uploadedFile.filepath)) {
        fs.unlinkSync(uploadedFile.filepath);
      }
      return res.status(400).json({
        success: false,
        error: 'Invalid file type. Please upload PDF, JPG, or PNG files only.'
      });
    }

    // Generate document ID
    const documentId = `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Generate unique filename for storage
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const extension = path.extname(uploadedFile.originalFilename || 'document');
    const baseName = path.basename(uploadedFile.originalFilename || 'document', extension);
    const sanitizedBaseName = baseName.replace(/[^a-zA-Z0-9.-]/g, '_').substring(0, 50);
    const uniqueFileName = `docverify/${user.id}/${timestamp}_${random}_${sanitizedBaseName}${extension}`;

    // Read file buffer
    const fileBuffer = fs.readFileSync(uploadedFile.filepath);

    // Calculate file hash to detect duplicates
    const fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    // Check if this document already exists for this user
    const { data: existingDoc } = await supabase
      .from('docverify_documents')
      .select('id, document_id, filename, uploaded_at')
      .eq('user_id', user.id)
      .eq('file_hash', fileHash)
      .single();

    if (existingDoc) {
      // Clean up temp file
      if (fs.existsSync(uploadedFile.filepath)) {
        fs.unlinkSync(uploadedFile.filepath);
      }
      return res.status(400).json({
        success: false,
        error: 'This document has already been uploaded.'
      });
    }

    // Check if bucket exists, create if it doesn't
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some(bucket => bucket.id === 'docverify_uploads');
      if (!bucketExists) {
        await supabase.storage.createBucket('docverify_uploads', {
          public: true,
          allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'],
          fileSizeLimit: 10485760,
        });
      }
    } catch {
      // Continue - we'll try to upload and get a more specific error if bucket doesn't exist
    }

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('docverify_uploads')
      .upload(uniqueFileName, fileBuffer, {
        contentType: uploadedFile.mimetype || 'application/octet-stream',
        upsert: false,
      });

    // Clean up temp file
    if (fs.existsSync(uploadedFile.filepath)) {
      fs.unlinkSync(uploadedFile.filepath);
    }

    if (uploadError) {
      let errorMessage = uploadError.message || 'Failed to upload file to storage';
      if (errorMessage.includes('Bucket not found') || errorMessage.includes('does not exist')) {
        errorMessage = 'Storage bucket not configured. Please create the "docverify_uploads" bucket in Supabase Storage.';
      }
      return res.status(500).json({
        success: false,
        error: errorMessage
      });
    }

    // Get public URL
    const { data: publicUrlData } = supabase.storage
      .from('docverify_uploads')
      .getPublicUrl(uniqueFileName);

    // Get user name for verification
    const { data: userData } = await supabase
      .from('users')
      .select('name')
      .eq('id', user.id)
      .single();

    const userProfileName = userData?.name || user.name || '';

    // Verify academic documents (PDF, JPG, or PNG - all types shown in UI)
    const isAcademicDocument = documentType === 'academic';
    let verificationResult = null;

    if (isAcademicDocument) {
      try {
        const { verifyAcademicDocument } = await import('@/lib/docverifyService');
        verificationResult = await verifyAcademicDocument(
          fileBuffer,
          user.id,
          userProfileName,
          documentId,
          publicUrlData.publicUrl,
          uploadedFile.mimetype || undefined
        );
      } catch (verifyError) {
        console.error('[DocVerify Upload] Verification error:', verifyError);
        verificationResult = {
          overallStatus: 'rejected' as const,
          extractedData: { extractionConfidence: 0.0, rawText: '' },
          authenticityResult: {
            status: 'failed' as const,
            confidence: 0.0,
            explanation: verifyError instanceof Error ? verifyError.message : 'Verification failed',
            checks: { tamperingDetected: false, layoutAnomalies: false, documentValid: false },
          },
          nameMatch: { matched: false, confidence: 0.0, userProfileName, extractedName: 'Not found' },
          duplicateCheck: { potentialDuplicates: [], flagged: false },
        };
      }
    }

    // Determine verification status for document - Simple: verified or rejected
    let verificationStatus: 'verified' | 'rejected' = 'rejected';
    if (verificationResult) {
      verificationStatus = verificationResult.overallStatus; // 'verified' or 'rejected'
    }

    // Prepare document data for new table
    const documentData: any = {
      user_id: user.id,
      document_id: documentId,
      type: documentType,
      filename: uploadedFile.originalFilename || 'document',
      url: publicUrlData.publicUrl,
      file_hash: fileHash,
      verification_status: verificationStatus,
      extracted_data: verificationResult?.extractedData || {},
      authenticity_result: verificationResult?.authenticityResult || {},
      duplicate_check: verificationResult?.duplicateCheck || {},
    };

    // Insert document into new table
    const { error: insertError } = await supabase
      .from('docverify_documents')
      .insert(documentData);

    if (insertError) {
      // Check for foreign key constraint violation
      if (insertError.message.includes('foreign key constraint') || 
          insertError.message.includes('user_id_key')) {
        return res.status(400).json({
          success: false,
          error: 'Your account is not properly set up. Please complete your profile setup before uploading documents.'
        });
      }
      
      return res.status(500).json({
        success: false,
        error: 'Failed to save document. Please try again or contact support if the problem persists.'
      });
    }

    // Update user's overall DocVerify status based on all documents
    const { data: allDocs } = await supabase
      .from('docverify_documents')
      .select('verification_status')
      .eq('user_id', user.id);

    let overallDocVerifyStatus = 'in_progress';
    if (allDocs && allDocs.length > 0) {
      const hasVerified = allDocs.some(doc => doc.verification_status === 'verified');
      const hasRejected = allDocs.some(doc => doc.verification_status === 'rejected');
      
      if (hasVerified && allDocs.every(doc => doc.verification_status === 'verified')) {
        // All documents verified
        overallDocVerifyStatus = 'completed';
      } else if (hasRejected) {
        // Some documents rejected
        overallDocVerifyStatus = 'flagged';
      } else if (hasVerified) {
        // Some verified, some pending
        overallDocVerifyStatus = 'in_progress';
      }
    }

    // Update user's DocVerify status
    await supabase
      .from('users')
      .update({
        docverify_status: overallDocVerifyStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id);

    return res.status(200).json({
      success: true,
      data: {
        documentId,
        filename: uploadedFile.originalFilename || 'document',
        url: publicUrlData.publicUrl,
        status: verificationStatus,
        verificationResult: verificationResult ? {
          overallStatus: verificationResult.overallStatus,
          nameMatch: verificationResult.nameMatch.matched,
        } : null,
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to upload document'
    });
  }
}

