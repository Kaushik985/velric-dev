"use strict";
/**
 * LinkedIn API client for posting content with images
 * Implements the LinkedIn Posts API v2
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeLinkedInImageUpload = initializeLinkedInImageUpload;
exports.uploadLinkedInImage = uploadLinkedInImage;
exports.createLinkedInPost = createLinkedInPost;
exports.shareToLinkedIn = shareToLinkedIn;
/**
 * Initialize image upload to LinkedIn
 * Step 1 of image upload process
 */
async function initializeLinkedInImageUpload(accessToken, personId) {
    const response = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'LinkedIn-Version': '202401',
            'X-Restli-Protocol-Version': '2.0.0',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            initializeUploadRequest: {
                owner: `urn:li:person:${personId}`,
            },
        }),
    });
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`LinkedIn image upload init failed: ${error}`);
    }
    const data = await response.json();
    return {
        uploadUrl: data.value.uploadUrl,
        imageUrn: data.value.image,
    };
}
/**
 * Upload image binary to LinkedIn
 * Step 2 of image upload process
 */
async function uploadLinkedInImage(accessToken, uploadUrl, imageBuffer) {
    const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'image/png',
        },
        body: imageBuffer, // Buffer is compatible with fetch body but TS doesn't recognize it
    });
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`LinkedIn image upload failed: ${error}`);
    }
}
/**
 * Create LinkedIn post with image
 * Step 3 of image upload process
 */
async function createLinkedInPost(accessToken, personId, text, imageUrn) {
    const response = await fetch('https://api.linkedin.com/rest/posts', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'LinkedIn-Version': '202401',
            'X-Restli-Protocol-Version': '2.0.0',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            author: `urn:li:person:${personId}`,
            commentary: text,
            visibility: 'PUBLIC',
            distribution: {
                feedDistribution: 'MAIN_FEED',
                targetEntities: [],
                thirdPartyDistributionChannels: [],
            },
            content: {
                media: {
                    title: 'Velric Wrapped 2026',
                    id: imageUrn,
                },
            },
            lifecycleState: 'PUBLISHED',
            isReshareDisabledByAuthor: false,
        }),
    });
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`LinkedIn post creation failed: ${error}`);
    }
    const data = await response.json();
    const postId = data.id; // e.g., "urn:li:share:7123456789"
    return {
        id: postId,
        url: `https://www.linkedin.com/feed/update/${postId}/`,
    };
}
/**
 * Complete LinkedIn share flow: upload image + create post
 * This is the main function to use for sharing to LinkedIn
 */
async function shareToLinkedIn(accessToken, personId, text, imageBuffer) {
    // Step 1: Initialize upload
    const { uploadUrl, imageUrn } = await initializeLinkedInImageUpload(accessToken, personId);
    // Step 2: Upload image
    await uploadLinkedInImage(accessToken, uploadUrl, imageBuffer);
    // Step 3: Create post
    const post = await createLinkedInPost(accessToken, personId, text, imageUrn);
    return post;
}
