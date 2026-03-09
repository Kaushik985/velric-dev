/**
 * Test script to verify Brevo SMTP credentials
 * Run with: node scripts/test-brevo.js
 */

import nodemailer from 'nodemailer';

async function testBrevoSMTP() {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();

  console.log('[TEST] Brevo SMTP Configuration:');
  console.log({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    auth: {
      user: senderEmail,
      pass: apiKey ? `${apiKey.substring(0, 10)}...` : 'NOT SET',
    },
  });

  if (!apiKey || !senderEmail) {
    console.error(
      '[TEST] ❌ Missing credentials. Set BREVO_API_KEY and BREVO_SENDER_EMAIL'
    );
    process.exit(1);
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp-relay.brevo.com',
      port: 587,
      secure: false,
      auth: {
        user: senderEmail,
        pass: apiKey,
      },
    });

    console.log('[TEST] Testing connection...');
    await transporter.verify();
    console.log('[TEST] ✅ Connection successful!');

    // Try sending a test email
    console.log('[TEST] Sending test email...');
    const result = await transporter.sendMail({
      from: senderEmail,
      to: senderEmail,
      subject: 'Test Email from Brevo SMTP',
      text: 'If you received this, Brevo SMTP is working correctly!',
      html: '<p>If you received this, Brevo SMTP is working correctly!</p>',
    });

    console.log('[TEST] ✅ Email sent successfully!');
    console.log('[TEST] Message ID:', result.messageId);
  } catch (error: any) {
    console.error('[TEST] ❌ Error:', {
      message: error.message,
      code: error.code,
      response: error.response,
      command: error.command,
    });
    process.exit(1);
  }
}

testBrevoSMTP();
