import { clubConfig } from './clubConfig';

export interface EmailRuntimeEnv {
  APP_URL?: string;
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

interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

interface BrandedEmailOptions {
  appUrl: string;
  preheader: string;
  badge?: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryNoteHtml?: string;
}

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailSendingConfigured(env: EmailRuntimeEnv | undefined): boolean {
  return Boolean(env?.SEND_EMAIL || env?.RESEND_API_KEY);
}

// Backwards-compatible alias
export const isMagicLinkEmailConfigured = isEmailSendingConfigured;

function resolveAppUrl(env: EmailRuntimeEnv | undefined, fallbackOrigin?: string): string {
  const raw = env?.APP_URL?.trim() || fallbackOrigin || (clubConfig.club.domain ? `https://${clubConfig.club.domain}` : '');
  return raw.replace(/\/+$/, '');
}

function renderBrandedEmailHtml({
  appUrl,
  preheader,
  badge,
  heading,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  secondaryNoteHtml,
}: BrandedEmailOptions): string {
  const clubName = escapeHtml(clubConfig.club.name);
  const tagline = escapeHtml(clubConfig.club.tagline || clubConfig.league.name);
  const logoUrl = appUrl && clubConfig.club.logoPath
    ? `${appUrl}${clubConfig.club.logoPath.startsWith('/') ? '' : '/'}${clubConfig.club.logoPath}`
    : '';
  const primary = clubConfig.theme.primary || '#0A5C36';
  const dark = clubConfig.theme.dark || '#063B22';
  const accent = clubConfig.theme.accent || '#FFD700';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f4;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 2px 10px rgba(0,0,0,0.04);">
            <!-- Club Brand Header -->
            <tr>
              <td style="background-color:${dark};border-bottom:4px solid ${accent};padding:22px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    ${
                      logoUrl
                        ? `<td width="56" valign="middle" style="padding-right:14px;">
                             <img src="${escapeHtml(logoUrl)}" alt="${clubName}" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:9999px;background:#ffffff;padding:3px;object-fit:contain;" />
                           </td>`
                        : ''
                    }
                    <td valign="middle">
                      <div style="font-size:20px;font-weight:800;letter-spacing:0.3px;color:#ffffff;line-height:1.2;">
                        ${clubName}
                      </div>
                      <div style="font-size:12px;color:rgba(255,255,255,0.82);margin-top:3px;">
                        ${tagline}
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding:28px;">
                ${
                  badge
                    ? `<div style="display:inline-block;background-color:#FFF2A8;color:${dark};font-size:11px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;padding:4px 10px;border-radius:9999px;margin-bottom:12px;">
                         ${escapeHtml(badge)}
                       </div>`
                    : ''
                }
                <h1 style="margin:0 0 14px;font-size:22px;font-weight:800;color:${primary};line-height:1.25;">
                  ${escapeHtml(heading)}
                </h1>
                <div style="font-size:15px;line-height:1.6;color:#262626;">
                  ${bodyHtml}
                </div>
                ${
                  ctaLabel && ctaUrl
                    ? `<div style="margin:24px 0 18px;">
                         <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background-color:${primary};color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:13px 26px;border-radius:10px;">
                           ${escapeHtml(ctaLabel)}
                         </a>
                       </div>
                       <p style="margin:0;font-size:12px;color:#737373;line-height:1.5;">
                         If the button doesn&apos;t work, copy and paste this link into your browser:<br />
                         <a href="${escapeHtml(ctaUrl)}" style="color:${primary};word-break:break-all;">${escapeHtml(ctaUrl)}</a>
                       </p>`
                    : ''
                }
                ${
                  secondaryNoteHtml
                    ? `<div style="margin-top:20px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#525252;line-height:1.5;">
                         ${secondaryNoteHtml}
                       </div>`
                    : ''
                }
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#fafafa;border-top:1px solid #e5e7eb;padding:16px 28px;font-size:12px;color:#737373;text-align:center;">
                <strong style="color:#404040;">${clubName}</strong>
                ${clubConfig.club.domain ? ` &middot; <a href="https://${escapeHtml(clubConfig.club.domain)}" style="color:${primary};text-decoration:none;">${escapeHtml(clubConfig.club.domain)}</a>` : ''}
                ${clubConfig.club.contactEmail ? `<br />Questions? Contact <a href="mailto:${escapeHtml(clubConfig.club.contactEmail)}" style="color:${primary};text-decoration:none;">${escapeHtml(clubConfig.club.contactEmail)}</a>` : ''}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendTransactionalEmail(
  env: EmailRuntimeEnv | undefined,
  { to, subject, html, text }: SendEmailPayload
): Promise<{ ok: boolean; error?: string }> {
  const clubName = clubConfig.club.name;
  const fromEmail =
    env?.MAGIC_LINK_FROM_EMAIL?.trim() ||
    (clubConfig.club.domain ? `noreply@${clubConfig.club.domain}` : clubConfig.club.contactEmail);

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

export async function sendMagicLinkEmail(
  env: EmailRuntimeEnv | undefined,
  { to, magicUrl, expiresMinutes }: { to: string; magicUrl: string; expiresMinutes: number }
): Promise<{ ok: boolean; error?: string }> {
  const clubName = clubConfig.club.name;
  const appUrl = resolveAppUrl(env);
  const subject = `Sign in to ${clubName}`;

  const text = [
    `Hi,`,
    ``,
    `Click the link below to sign in to ${clubName}:`,
    magicUrl,
    ``,
    `This link expires in ${expiresMinutes} minutes and can only be used once. Once signed in, you'll stay logged in on that device for 90 days.`,
    `If you didn't request this link, you can safely ignore this email.`,
  ].join('\n');

  const html = renderBrandedEmailHtml({
    appUrl,
    preheader: `Your one-click sign-in link for ${clubName} (valid for ${expiresMinutes} minutes).`,
    badge: 'Club Sign-In',
    heading: `Sign in to ${clubConfig.club.shortName}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Click the button below to sign in to your club account. Your session will stay signed in on this device for <strong>90 days</strong>.</p>
    `,
    ctaLabel: `Sign In to ${clubConfig.club.shortName}`,
    ctaUrl: magicUrl,
    secondaryNoteHtml: `This link expires in <strong>${expiresMinutes} minutes</strong> and can only be used once. If you didn&apos;t request this email, you can safely ignore it.`,
  });

  return sendTransactionalEmail(env, { to, subject, html, text });
}

export async function sendSignupAdminNotificationEmail(
  env: EmailRuntimeEnv | undefined,
  params: {
    firstName: string;
    lastName: string;
    displayName: string;
    email: string;
    experienceLevel: string;
    ballSize: string;
    preferredPositions: string;
    notes: string;
    fallbackOrigin?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const adminEmail = clubConfig.club.contactEmail?.trim();
  if (!adminEmail) return { ok: false, error: 'No contactEmail configured' };

  const appUrl = resolveAppUrl(env, params.fallbackOrigin);
  const fullName = `${params.firstName} ${params.lastName}`.trim();
  const expLabelMap: Record<string, string> = {
    beginner: 'Complete Beginner (Training Squad)',
    some: 'Some Softball / Baseball Experience',
    experienced: 'Experienced Player',
    existing_member: 'Existing Club Player (Linking Email)',
  };
  const expLabel = expLabelMap[params.experienceLevel] || params.experienceLevel;
  const adminUrl = `${appUrl}/admin`;
  const subject = `New Player Sign-Up: ${fullName} (${clubConfig.club.shortName})`;

  const detailRows = [
    ['Name', fullName],
    ['Display Name', params.displayName || fullName],
    ['Email', params.email],
    ['Experience', expLabel],
    ['Ball Size', params.ballSize ? `${params.ballSize}" Ball` : 'Not specified'],
    ['Preferred Positions', params.preferredPositions || 'Not specified'],
    ['Notes', params.notes || 'None'],
  ];

  const tableRowsHtml = detailRows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;font-weight:700;text-transform:uppercase;color:#525252;width:150px;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#171717;vertical-align:top;">
            ${escapeHtml(val)}
          </td>
        </tr>`
    )
    .join('');

  const html = renderBrandedEmailHtml({
    appUrl,
    preheader: `${fullName} (${params.email}) has requested player access on ${clubConfig.club.shortName}.`,
    badge: 'Admin Action Needed',
    heading: `New Player Sign-Up Request`,
    bodyHtml: `
      <p style="margin:0 0 16px;"><strong>${escapeHtml(fullName)}</strong> has submitted a player sign-up request. Open the <strong>Sign-Ups</strong> tab in Admin to approve them (or link to an existing roster player) and assign their squad.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:10px;border-collapse:separate;overflow:hidden;background:#fafafa;">
        ${tableRowsHtml}
      </table>
    `,
    ctaLabel: 'Review in Admin Dashboard',
    ctaUrl: adminUrl,
  });

  const text = [
    `New Player Sign-Up Request for ${clubConfig.club.name}`,
    ``,
    ...detailRows.map(([k, v]) => `${k}: ${v}`),
    ``,
    `Review and approve in Admin: ${adminUrl}`,
  ].join('\n');

  return sendTransactionalEmail(env, { to: adminEmail, subject, html, text });
}

export async function sendSignupApprovedEmail(
  env: EmailRuntimeEnv | undefined,
  params: {
    to: string;
    firstName: string;
    teamName?: string | null;
    fallbackOrigin?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const appUrl = resolveAppUrl(env, params.fallbackOrigin);
  const loginUrl = `${appUrl}/login?next=/rsvp`;
  const profileUrl = `${appUrl}/profile`;
  const clubName = clubConfig.club.name;
  const firstName = params.firstName.trim() || 'there';
  const subject = `Welcome to ${clubName}! Your player access is approved`;

  const squadLineHtml = params.teamName
    ? `<p style="margin:0 0 12px;">You&apos;ve been added to <strong>${escapeHtml(params.teamName)}</strong>.</p>`
    : '';
  const squadLineText = params.teamName ? `You've been added to ${params.teamName}.\n\n` : '';

  const html = renderBrandedEmailHtml({
    appUrl,
    preheader: `Your ${clubConfig.club.shortName} player account is ready. Sign in now to RSVP!`,
    badge: 'Access Approved',
    heading: `Welcome to ${clubConfig.club.shortName}, ${firstName}!`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Great news! A club admin has approved your player account for <strong>${escapeHtml(clubName)}</strong>.</p>
      ${squadLineHtml}
      <p style="margin:0 0 14px;">You can now sign in with <strong>${escapeHtml(params.to)}</strong> using either an <strong>Email Sign-In Link</strong> or <strong>Google</strong> to RSVP for upcoming training and games. Once signed in, you&apos;ll stay logged in for 90 days.</p>
      <div style="background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;margin:16px 0 4px;font-size:13px;color:#14532d;">
        <strong>Quick tip after signing in:</strong> Visit <a href="${escapeHtml(profileUrl)}" style="color:${clubConfig.theme.primary};font-weight:700;">My Profile</a> to add your phone number and Next of Kin / emergency contact details. Your full name and personal details are kept strictly private for captains and admins only.
      </div>
    `,
    ctaLabel: 'Sign In & RSVP Now',
    ctaUrl: loginUrl,
  });

  const text = [
    `Hi ${firstName},`,
    ``,
    `Great news! A club admin has approved your player account for ${clubName}.`,
    ``,
    `${squadLineText}You can now sign in with ${params.to} using an Email Sign-In Link or Google to RSVP for upcoming training and games:`,
    loginUrl,
    ``,
    `Quick tip after signing in: visit ${profileUrl} to add your phone number and Next of Kin / emergency contact details. Your personal details are kept strictly private for captains and admins only.`,
    ``,
    `See you on the diamond!`,
    clubName,
  ].join('\n');

  return sendTransactionalEmail(env, { to: params.to, subject, html, text });
}

export async function sendSecurityAlertEmail(
  env: EmailRuntimeEnv | undefined,
  params: {
    reason: string;
    ipHash: string;
    ipCount15m: number;
    siteUnknown15m: number;
    siteRateLimited15m: number;
    fallbackOrigin?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const adminEmail = clubConfig.club.contactEmail?.trim();
  if (!adminEmail) return { ok: false, error: 'No contactEmail configured' };

  const appUrl = resolveAppUrl(env, params.fallbackOrigin);
  const subject = `Security Alert: Unusual Sign-In Activity (${clubConfig.club.shortName})`;

  const rows = [
    ['Trigger', params.reason],
    ['Client IP Fingerprint', params.ipHash],
    ['Unknown Lookups (This IP, 15m)', String(params.ipCount15m)],
    ['Total Unknown Lookups (Site, 15m)', String(params.siteUnknown15m)],
    ['Rate-Limited Requests (Site, 15m)', String(params.siteRateLimited15m)],
  ];

  const rowsHtml = rows
    .map(
      ([k, v]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #fecaca;font-size:12px;font-weight:700;text-transform:uppercase;color:#7f1d1d;width:210px;">
            ${escapeHtml(k)}
          </td>
          <td style="padding:8px 12px;border-bottom:1px solid #fecaca;font-size:14px;color:#171717;font-family:monospace;">
            ${escapeHtml(v)}
          </td>
        </tr>`
    )
    .join('');

  const html = renderBrandedEmailHtml({
    appUrl,
    preheader: `Unusual magic-link sign-in activity detected on ${clubConfig.club.shortName}.`,
    badge: 'Security Alert',
    heading: 'Unusual Sign-In Activity Detected',
    bodyHtml: `
      <p style="margin:0 0 14px;">Automated rate limiting detected an unusual spike in email sign-in lookups on <strong>${escapeHtml(clubConfig.club.name)}</strong>. Requests above the threshold are being blocked automatically (HTTP 429).</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #fecaca;border-radius:10px;border-collapse:separate;overflow:hidden;background:#fef2f2;">
        ${rowsHtml}
      </table>
      <p style="margin:14px 0 0;font-size:13px;color:#525252;">You will receive at most one alert per hour while elevated activity continues. If this continues, you can enable Cloudflare Bot Fight Mode or Turnstile on <code>/login</code>.</p>
    `,
    ctaLabel: 'Open Club Admin',
    ctaUrl: `${appUrl}/admin`,
  });

  const text = [
    `Security Alert: Unusual Sign-In Activity on ${clubConfig.club.name}`,
    ``,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ``,
    `Requests above the threshold are automatically rate-limited (HTTP 429). Alerts are throttled to at most 1 per hour.`,
  ].join('\n');

  return sendTransactionalEmail(env, { to: adminEmail, subject, html, text });
}
