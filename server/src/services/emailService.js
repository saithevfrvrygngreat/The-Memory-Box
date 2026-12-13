import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

function createTransporter() {
  const { host, port, user, pass, mailFrom } = env.smtp;
  if (!host || !user || !pass || !mailFrom) {
    const err = new Error(
      'Email service is not configured. Please fill SMTP_USER, SMTP_PASS, and MAIL_FROM in server/.env.'
    );
    err.statusCode = 502;
    throw err;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

function buildOtpEmailHtml(otp, expiresMinutes) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#fff0f6;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;color:#4a152b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(135deg,#fff0f6 0%,#ffd1e3 100%);padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#ffffff;border-radius:24px;border:1px solid #ffd1e3;box-shadow:0 16px 40px rgba(255,79,147,0.16);overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#ff4f93 0%,#ff85b3 100%);padding:28px 24px;text-align:center;">
              <div style="font-size:32px;line-height:1;">&#128151;</div>
              <h1 style="margin:10px 0 0;font-size:24px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">The Memory Box 📸</h1>
              <p style="margin:6px 0 0;font-size:14px;color:#fff0f6;">Our Private Memories</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px;text-align:center;">
              <p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#4a152b;">
                Use the verification code below to unlock our photo album:
              </p>
              <div style="margin:24px auto;padding:18px 24px;background-color:#fff0f6;border:2px dashed #ff85b3;border-radius:16px;display:inline-block;">
                <span style="font-size:34px;font-weight:800;letter-spacing:10px;color:#ff4f93;font-family:monospace;">${otp}</span>
              </div>
              <p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:#7a3350;">
                This code expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.
              </p>
              <p style="margin:18px 0 0;font-size:12px;color:#9e5b76;">
                If you did not try to sign in, you can safely ignore this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

function isBrevoApiKey() {
  return (
    env.smtp.host.toLowerCase().includes('brevo.com') &&
    env.smtp.pass.startsWith('xkeysib-')
  );
}

async function sendViaBrevoApi({ from, to, subject, text, html }) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': env.smtp.pass,
    },
    body: JSON.stringify({
      sender: { name: 'The Memory Box', email: from },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errText}`);
  }
}

export async function sendOtpEmail(toEmail, otp) {
  const subject = 'Your Verification Code - The Memory Box 📸';
  const text = `Your verification code for "The Memory Box 📸" is ${otp}. It expires in ${env.otpTtlMinutes} minutes and can only be used once.`;
  const html = buildOtpEmailHtml(otp, env.otpTtlMinutes);

  if (isBrevoApiKey()) {
    if (!env.smtp.mailFrom) {
      const err = new Error(
        'Email service is not configured. Please fill MAIL_FROM in server/.env.'
      );
      err.statusCode = 502;
      throw err;
    }
    try {
      await sendViaBrevoApi({
        from: env.smtp.mailFrom,
        to: toEmail,
        subject,
        text,
        html,
      });
      return;
    } catch (err) {
      const wrapped = new Error(
        `Failed to send verification email: ${err.message || 'Brevo error'}`
      );
      wrapped.statusCode = 502;
      throw wrapped;
    }
  }

  const transporter = createTransporter();
  try {
    await transporter.sendMail({
      from: env.smtp.mailFrom,
      to: toEmail,
      subject,
      text,
      html,
    });
  } catch (err) {
    const wrapped = new Error(
      `Failed to send verification email: ${err.message || 'SMTP error'}`
    );
    wrapped.statusCode = 502;
    throw wrapped;
  }
}
