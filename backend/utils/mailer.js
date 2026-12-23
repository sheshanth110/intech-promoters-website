import nodemailer from "nodemailer";

function getTransport() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_PORT } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
}

export async function sendLeadNotification(subject, text) {
  const transport = getTransport();
  if (!transport || !process.env.COMPANY_EMAIL || !process.env.MAIL_FROM) return false;
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: process.env.COMPANY_EMAIL,
    subject,
    text,
  });
  return true;
}
