import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

const supabase = getPooledSupabaseClient();

type DocVerifyStatus = 'not_started' | 'skipped' | 'in_progress' | 'completed' | 'flagged';

    interface DocVerifyStatusResponse {
  success: boolean;
  data?: {
    status: DocVerifyStatus;
    documents?: Array<{
      id: string;
      type: string;
      filename: string;
      url?: string;
      uploadedAt: string;
      verificationStatus: 'verified' | 'rejected';
      // V1: Additional verification fields
      extractedData?: {
        candidateName?: string;
        institutionName?: string;
        gpa?: number;
        extractionConfidence: number;
      };
      authenticityResult?: {
        status: 'verified' | 'suspicious' | 'failed';
        confidence: number;
        explanation: string;
      };
      duplicateCheck?: {
        potentialDuplicates: string[];
        flagged: boolean;
      };
    }>;
    lastUpdated?: string;
  };
  error?: string;
}

/**
 * GET /api/docverify/status
 * Returns the current DocVerify status for the authenticated user
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<DocVerifyStatusResponse>
) {
  if (req.method !== 'GET') {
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

    // Fetch DocVerify status from users table
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('docverify_status')
      .eq('id', user.id)
      .single();

    if (userError) {
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch verification status'
      });
    }

    // Fetch documents from new table
    const { data: documentsData, error: docsError } = await supabase
      .from('docverify_documents')
      .select('*')
      .eq('user_id', user.id)
      .order('uploaded_at', { ascending: false });

    if (docsError) {
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch documents'
      });
    }

    // Transform documents to match expected format
    const documents = (documentsData || []).map((doc: any) => ({
      id: doc.document_id,
      type: doc.type,
      filename: doc.filename,
      url: doc.url,
      uploadedAt: doc.uploaded_at,
      verificationStatus: doc.verification_status,
      extractedData: doc.extracted_data || {},
      authenticityResult: doc.authenticity_result || {},
      duplicateCheck: doc.duplicate_check || {},
    }));

    // Recalculate status based on actual documents
    let finalStatus: DocVerifyStatus = 'not_started';
    
    if (documents.length === 0) {
      // No documents - use stored status or default to not_started
      finalStatus = (userData?.docverify_status as DocVerifyStatus) || 'not_started';
    } else {
      // Check document verification statuses
      const hasVerified = documents.some(doc => doc.verificationStatus === 'verified');
      const hasRejected = documents.some(doc => doc.verificationStatus === 'rejected');
      const allVerified = documents.length > 0 && documents.every(doc => doc.verificationStatus === 'verified');
      
      if (allVerified) {
        // All documents verified
        finalStatus = 'completed';
      } else if (hasVerified) {
        // At least one verified document - user is verified
        finalStatus = 'completed';
      } else if (hasRejected) {
        // Some documents rejected
        finalStatus = 'flagged';
      } else {
        // Documents uploaded but pending verification
        finalStatus = 'in_progress';
      }
    }

    // Get last updated from most recent document
    const lastUpdated = documents.length > 0 
      ? documents[0].uploadedAt 
      : null;

    return res.status(200).json({
      success: true,
      data: {
        status: finalStatus,
        documents,
        lastUpdated
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch verification status'
    });
  }
}

