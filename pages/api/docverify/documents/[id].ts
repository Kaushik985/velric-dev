import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

const supabase = getPooledSupabaseClient();

interface DeleteResponse {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * DELETE /api/docverify/documents/[id]
 * Removes a document from verification
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<DeleteResponse>
) {
  if (req.method !== 'DELETE') {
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

    if (!supabase) {
      return res.status(500).json({
        success: false,
        error: 'Database connection not configured'
      });
    }

    const { id } = req.query;
    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Document ID is required'
      });
    }

    // Check if document exists and belongs to user
    const { data: documentToDelete, error: findError } = await supabase
      .from('docverify_documents')
      .select('id, document_id, filename')
      .eq('document_id', id)
      .eq('user_id', user.id)
      .single();

    if (findError || !documentToDelete) {
      return res.status(404).json({
        success: false,
        error: 'Document not found'
      });
    }

    // Delete document from table
    const { error: deleteError } = await supabase
      .from('docverify_documents')
      .delete()
      .eq('document_id', id)
      .eq('user_id', user.id);

    if (deleteError) {
      return res.status(500).json({
        success: false,
        error: 'Failed to remove document'
      });
    }

    // Get remaining documents to determine new status
    const { data: remainingDocs } = await supabase
      .from('docverify_documents')
      .select('verification_status')
      .eq('user_id', user.id);

    // Determine new status based on remaining documents
    let newStatus: 'not_started' | 'skipped' | 'in_progress' | 'completed' | 'flagged' = 'not_started';
    
    if (!remainingDocs || remainingDocs.length === 0) {
      newStatus = 'not_started';
    } else {
      const hasVerified = remainingDocs.some((doc: any) => doc.verification_status === 'verified');
      const hasRejected = remainingDocs.some((doc: any) => doc.verification_status === 'rejected');
      
      if (hasVerified && remainingDocs.every((doc: any) => doc.verification_status === 'verified')) {
        // All documents verified
        newStatus = 'completed';
      } else if (hasRejected) {
        // Some documents rejected
        newStatus = 'flagged';
      } else if (hasVerified) {
        // Some verified, some rejected
        newStatus = 'in_progress';
      } else {
        newStatus = 'in_progress';
      }
    }

    // Update user's DocVerify status
    const { error: updateError } = await supabase
      .from('users')
      .update({
        docverify_status: newStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id);

    // Don't fail the request if status update fails

    return res.status(200).json({
      success: true,
      message: 'Document removed successfully'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to remove document'
    });
  }
}

