import nodemailer from 'nodemailer';

// Delivery modes, picked once at start-up:
//   gmail — SMTP_USER/SMTP_PASS set: real delivery through Gmail SMTP.
//   demo  — no credentials but DEMO_SMTP_HOST set (docker compose): every e-mail is sent to
//           the bundled Mailpit inbox, where it can be opened at MAIL_DEMO_URL.
//   log   — neither (unit tests, bare local runs): e-mails are only written to the log.
const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM,
  DEMO_SMTP_HOST,
  DEMO_SMTP_PORT,
  MAIL_DEMO_URL,
} = process.env;

export const mode = SMTP_USER && SMTP_PASS ? 'gmail' : DEMO_SMTP_HOST ? 'demo' : 'log';

function createTransport() {
  if (mode === 'gmail') {
    return nodemailer.createTransport({
      host: SMTP_HOST || 'smtp.gmail.com',
      port: Number(SMTP_PORT || 465),
      secure: Number(SMTP_PORT || 465) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  if (mode === 'demo') {
    return nodemailer.createTransport({
      host: DEMO_SMTP_HOST,
      port: Number(DEMO_SMTP_PORT || 1025),
      secure: false,
      ignoreTLS: true,
    });
  }
  return nodemailer.createTransport({ jsonTransport: true });
}

const transport = createTransport();
const from = MAIL_FROM || SMTP_USER || 'Circuit <no-reply@circuit.local>';

export async function sendMail({ to, subject, html }) {
  const info = await transport.sendMail({ from, to, subject, html });
  if (mode === 'gmail') {
    console.log(`[notification] sent "${subject}" to ${to} (${info.messageId})`);
  } else if (mode === 'demo') {
    console.log(`[notification] delivered "${subject}" for ${to} to the demo inbox ${MAIL_DEMO_URL || ''}`);
  } else {
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    console.log(`[notification] SMTP not configured — would send "${subject}" to ${to}`, links);
  }
}

export async function verifyMailer() {
  if (mode === 'log') {
    console.warn('[notification] SMTP_USER/SMTP_PASS not set — e-mails will be logged instead of sent');
    return;
  }
  try {
    await transport.verify();
    console.log(
      mode === 'gmail'
        ? '[notification] SMTP connection verified'
        : `[notification] no Gmail credentials — e-mails go to the demo inbox ${MAIL_DEMO_URL || DEMO_SMTP_HOST}`,
    );
  } catch (err) {
    console.error(`[notification] SMTP verify failed (${mode}):`, err.message);
  }
}
