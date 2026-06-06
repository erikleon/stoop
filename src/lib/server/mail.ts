// Outbound email via Resend's HTTP API (no SDK — keeps the Workers bundle small
// and avoids Node SMTP sockets). Only used for magic-link sign-in.
//
// In local dev without a RESEND_API_KEY we log the link to the server console
// instead of sending, so the flow is testable end-to-end with no setup.

import { SITE_NAME } from '$lib/config';

interface MailEnv {
	RESEND_API_KEY?: string;
	MAIL_FROM?: string;
}

function escapeHtml(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

/**
 * Email a one-time sign-in link. Throws if the provider rejects the send so the
 * caller can surface a generic "try again" (failure is independent of whether
 * the address is a member, so this leaks no membership info).
 */
export async function sendLoginLink(env: MailEnv, to: string, url: string): Promise<void> {
	const subject = `Your sign-in link for ${SITE_NAME}`;
	const text =
		`Sign in to ${SITE_NAME} by opening this link:\n\n${url}\n\n` +
		`It expires in 15 minutes and can be used once. ` +
		`If you didn't request this, you can ignore this email.`;
	const safeUrl = escapeHtml(url);
	const html =
		`<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;color:#1c1917">` +
		`<h2 style="font-size:18px">Sign in to ${SITE_NAME}</h2>` +
		`<p>Click the button below to sign in. This link expires in 15 minutes and can be used once.</p>` +
		`<p><a href="${safeUrl}" style="display:inline-block;background:#1c1917;color:#fff;` +
		`padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Sign in</a></p>` +
		`<p style="font-size:12px;color:#78716c">If the button doesn't work, paste this into your browser:<br>` +
		`<span style="word-break:break-all">${safeUrl}</span></p>` +
		`<p style="font-size:12px;color:#78716c">If you didn't request this, you can ignore this email.</p>` +
		`</div>`;

	if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
		console.log(`[mail] no RESEND_API_KEY/MAIL_FROM set — login link for ${to}:\n${url}`);
		return;
	}

	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${env.RESEND_API_KEY}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text, html })
	});

	if (!res.ok) {
		const detail = await res.text().catch(() => '');
		console.error('resend send failed', res.status, detail);
		throw new Error('email send failed');
	}
}
