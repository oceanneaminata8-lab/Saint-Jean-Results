export async function deliverPending(store, config) {
  if (config.emailMode === "development") {
    return store.transaction((state) => {
      for (const mail of state.mail.filter((m) => m.status === "PENDING"))
        mail.status = "DEVELOPMENT_INBOX";
    });
  }
  const nodemailer = (await import("nodemailer")).default;
  const transport = nodemailer.createTransport({
    requireTLS: config.production && process.env.SMTP_SECURE !== "true",
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  for (const message of (await store.read()).mail.filter(
    (m) => m.status === "PENDING" && m.attempts < 5,
  )) {
    try {
      await transport.sendMail({
        from: process.env.EMAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.body,
      });
      await store.transaction((state) => {
        const row = state.mail.find((m) => m.id === message.id);
        row.status = "SENT";
        row.sentAt = new Date().toISOString();
        row.body = "[Delivered]";
      });
    } catch {
      await store.transaction((state) => {
        const row = state.mail.find((m) => m.id === message.id);
        row.attempts++;
        row.lastAttemptAt = new Date().toISOString();
      });
    }
  }
  transport.close();
}
