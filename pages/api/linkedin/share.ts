import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import {
  getLinkedInAccessToken,
  getLinkedInPersonId,
  updateLinkedInLastUsed
} from '@/lib/linkedinOAuth';
import { shareToLinkedIn } from '@/lib/linkedinClient';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const { image, text } = req.body;

    if (!image || !text) {
      return res.status(400).json({
        success: false,
        error: 'Missing image or text'
      });
    }

    // Get LinkedIn access token
    const accessToken = await getLinkedInAccessToken(user.id);
    if (!accessToken) {
      return res.status(401).json({
        success: false,
        error: 'LinkedIn not connected',
        needsAuth: true
      });
    }

    // Get LinkedIn person ID
    const personId = await getLinkedInPersonId(user.id);
    if (!personId) {
      return res.status(400).json({
        success: false,
        error: 'LinkedIn person ID not found'
      });
    }

    // Convert base64 to buffer
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // Validate image size (LinkedIn limit: 5MB)
    if (imageBuffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: 'Image too large (max 5MB)'
      });
    }

    // Share to LinkedIn
    const post = await shareToLinkedIn(
      accessToken,
      personId,
      text,
      imageBuffer
    );

    // Update last_used_at timestamp
    await updateLinkedInLastUsed(user.id);

    return res.status(200).json({
      success: true,
      postId: post.id,
      postUrl: post.url,
    });
  } catch (error) {
    console.error('LinkedIn share error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Check if it's an authentication error
    if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
      return res.status(401).json({
        success: false,
        error: 'LinkedIn token expired',
        needsAuth: true
      });
    }

    return res.status(500).json({
      success: false,
      error: 'Failed to share to LinkedIn',
      details: errorMessage
    });
  }
}
