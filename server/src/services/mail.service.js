const nodemailer = require("nodemailer");

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendMail({ to, subject, text, html }) {
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || "no-reply@student-planner.local";

  // In local dev without SMTP credentials, log instead of failing
  if (!isSmtpConfigured()) {
    console.log(
      [
        "[MAIL DRY RUN]",
        `To: ${to}`,
        `From: ${from}`,
        `Subject: ${subject}`,
        "Body:",
        text,
        "---",
      ].join("\n")
    );
    return { dryRun: true };
  }

  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    ...(html ? { html } : {}),
  });
  return { dryRun: false, messageId: info.messageId };
}

module.exports = {
  isSmtpConfigured,
  sendMail,
};
