import nodemailer from "nodemailer";

const DEFAULT_SMTP_TIMEOUT_MS = 8000;

/**
 * Sends email via Google Apps Script HTTPS webhook if EMAIL_WEBHOOK_URL is configured.
 * Useful on hosts like Render free tier where outbound SMTP ports (25/465/587) are blocked.
 */
const sendViaWebhook = async ({ to, subject, html, text, fromName, replyTo }) => {
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  if (!webhookUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to,
        subject,
        html,
        text,
        fromName,
        replyTo,
        secret: process.env.EMAIL_WEBHOOK_SECRET || "",
      }),
      signal: controller.signal,
    });
    const raw = await res.text();
    let parsed = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { raw };
    }
    if (!res.ok || parsed.success === false) {
      throw new Error(parsed.message || `Webhook email failed (${res.status})`);
    }
    return { provider: "webhook", response: parsed };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Sends email via Brevo Transactional Email REST API (HTTPS port 443) if BREVO_API_KEY is set.
 */
const sendViaBrevo = async ({ to, subject, html, text, fromName, replyTo }) => {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.MAIL_USER)?.trim();
  if (!apiKey || !senderEmail) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const payload = {
      sender: { name: fromName || "RideEase", email: senderEmail },
      to: [{ email: to }],
      subject,
      ...(html ? { htmlContent: html } : {}),
      ...(text ? { textContent: text } : {}),
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
    };

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Brevo API failed (${res.status}): ${errBody}`);
    }
    return { provider: "brevo" };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Sends email via Gmail SMTP with bounded timeouts so requests never hang indefinitely.
 */
const sendViaSmtp = async ({ to, subject, html, text, fromName, replyTo }) => {
  const user = process.env.MAIL_USER?.trim();
  const pass = process.env.MAIL_PASS?.trim();
  if (!user || !pass) {
    throw new Error("Email service is not configured (set EMAIL_WEBHOOK_URL, BREVO_API_KEY, or MAIL_USER/MAIL_PASS)");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    connectionTimeout: DEFAULT_SMTP_TIMEOUT_MS,
    greetingTimeout: DEFAULT_SMTP_TIMEOUT_MS,
    socketTimeout: DEFAULT_SMTP_TIMEOUT_MS + 2000,
  });

  await transporter.sendMail({
    from: `"${fromName || "RideEase App"}" <${user}>`,
    to,
    ...(replyTo ? { replyTo } : {}),
    subject,
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
  });
  return { provider: "smtp" };
};

/**
 * Unified email sender: tries HTTPS providers first (Render-safe), then falls back to bounded SMTP.
 */
export const sendEmail = async (options) => {
  if (process.env.EMAIL_WEBHOOK_URL?.trim()) {
    return sendViaWebhook(options);
  }
  if (process.env.BREVO_API_KEY?.trim()) {
    return sendViaBrevo(options);
  }
  return sendViaSmtp(options);
};
