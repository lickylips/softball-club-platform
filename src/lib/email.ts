import { clubConfig } from './clubConfig';

interface SendMagicLinkParams {
  to: string;
  magicUrl: string;
  expiresMinutes: number;
}

interface EmailRuntimeEnv {
  RESEND_API_KEY?: string;
  MAGIC_LINK_FROM_EMAIL?: string;
  SEND_EMAIL?: {
    send: (message: {
      from: string | { email: string; name?: string };
      to: string | string[];
      subject: string;
      html?: string;
      text?: string;
    }) => Promise<unknown>;
  };
}

export function isMagicLinkEmailConfigured(env: EmailRuntimeEnv | undefined): boolean {
  return Boolean(env?.SEND_EMAIL || env?.RESEND_API_KEY);
}

export async function sendMagicLinkEmail(
  env: EmailRuntimeEnv | undefined,
  { to, magicUrl, expiresMinutes }: SendMagicLinkParams
): Promise<{ ok: boolean; error?: string }> {
  const clubName = clubConfig.club.name;
  const fromEmail =
    env?.MAGIC_LINK_FROM_EMAIL?.trim() ||
    (clubConfig.club.domain ? `noreply@${clubConfig.club.domain}` : clubConfig.club.contactEmail);
  const subject = `Sign in to ${clubName}`;

  const text = [
    `Hi,`,
    ``,
    `Click the link below to sign in to ${clubName}:`,
    magicUrl,
    ``,
    `This link expires in ${expiresMinutes} minutes and can only be used once.`,
    `If you didn't request this link, you can safely ignore this email.`,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #171717;">
      <h2 style="margin: 0 0 12px; color: ${clubConfig.theme.primary};">${clubName}</h2>
      <p style="font-size: 15px; line-height: 1.5;">
        Click the button below to sign in to your club account. Your session will stay signed in on this device for 90 days.
      </p>
      <p style="margin: 24px 0;">
        <a href="${magicUrl}" style="display: inline-block; background-color: ${clubConfig.theme.primary}; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 8px; font-size: 15px;">
          Sign In to ${clubConfig.club.shortName}
        </a>
      </p>
      <p style="font-size: 12px; color: #525252; line-height: 1.5;">
        This link expires in ${expiresMinutes} minutes and can only be used once. If the button does not work, copy and paste this link into your browser:<br />
        <a href="${magicUrl}" style="color: ${clubConfig.theme.primary}; word-break: break-all;">${magicUrl}</a>
      </p>
      <p style="font-size: 12px; color: #737373;">
        If you didn't request this email, you can safely ignore it.
      </p>
    </div>
  `.trim();

  if (env?.SEND_EMAIL) {
    try {
      await env.SEND_EMAIL.send({
        from: { email: fromEmail, name: clubName },
        to,
        subject,
        html,
        text,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Cloudflare Email send failed' };
    }
  }

  if (env?.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${clubName} <${fromEmail}>`,
        to: [to],
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `Email provider error (${res.status}): ${errText.slice(0, 120)}` };
    }
    return { ok: true };
  }

  return { ok: false, error: 'Email sending is not configured on this site yet.' };
}
