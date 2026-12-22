const nodemailer = require('nodemailer');

let transporter = null;

const ROOM_TYPE_LABELS = {
  meeting_room: 'Meeting room',
  boardroom: 'Boardroom',
  focus_pod: 'Focus pod',
  individual_room: 'Individual room',
  call_room: 'Call room',
};

function getRoomTypeLabel(type) {
  return ROOM_TYPE_LABELS[type] || 'Meeting room';
}

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

function formatUtc(date) {
  return new Date(date).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendBookingConfirmation({
  to,
  name,
  title,
  roomName,
  roomType,
  location,
  startTime,
  endTime,
}) {
  if (!isSmtpConfigured()) {
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const typeLabel = getRoomTypeLabel(roomType);
  const startLabel = formatUtc(startTime);
  const endLabel = formatUtc(endTime);

  const text = [
    `Hi ${name || 'there'},`,
    '',
    'Your booking is confirmed.',
    '',
    `Meeting: ${title}`,
    `Type: ${typeLabel}`,
    `Room: ${roomName}${location ? ` (${location})` : ''}`,
    `Start: ${startLabel}`,
    `End: ${endLabel}`,
    '',
    'Roomline',
  ].join('\n');

  const html = `
    <div style="font-family: sans-serif; color: #181715; line-height: 1.5; max-width: 480px;">
      <p>Hi ${escapeHtml(name || 'there')},</p>
      <p>Your booking is confirmed.</p>
      <table style="border-collapse: collapse; margin: 16px 0; font-size: 14px;">
        <tr><td style="padding: 4px 12px 4px 0; color: #5E5952;">Meeting</td><td><strong>${escapeHtml(title)}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #5E5952;">Type</td><td>${escapeHtml(typeLabel)}</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #5E5952;">Room</td><td>${escapeHtml(roomName)}${location ? ` (${escapeHtml(location)})` : ''}</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #5E5952;">Start</td><td>${escapeHtml(startLabel)}</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #5E5952;">End</td><td>${escapeHtml(endLabel)}</td></tr>
      </table>
      <p style="color: #5E5952; font-size: 13px;">Roomline</p>
    </div>
  `;

  await getTransporter().sendMail({
    from,
    to,
    subject: `Booking confirmed: ${typeLabel} - ${roomName}`,
    text,
    html,
  });
}

module.exports = { sendBookingConfirmation };
