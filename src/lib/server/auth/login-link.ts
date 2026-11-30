import { m } from '../../paraglide/messages.js';
import { renderMail, sendMail } from '../mail.js';
import { createLoginToken } from './index.js';

/**
 * Mails a login (log in, and prove the address): a 6-digit code to type where the login started,
 * and a magic link for the same. `next`: where to go afterwards – already checked with safeNext.
 * Throws when the mail can't be sent.
 */
export async function sendLoginLink(email: string, next: string | null, origin: string) {
	const { token, code } = createLoginToken(email, next);
	const link = `${origin}/auth/link?token=${encodeURIComponent(token)}`;
	await sendMail({
		to: email,
		subject: m.mail_login_subject({ code }),
		...renderMail({
			paragraphs: [m.mail_login_intro()],
			code,
			after: [m.mail_login_validity(), m.mail_login_or_link()],
			action: { label: m.mail_login_button(), url: link },
			footer: m.mail_login_footer()
		})
	});
}
