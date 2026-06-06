import type { SessionUser } from '$lib/server/auth';

declare global {
	namespace App {
		interface Locals {
			/** Populated by the auth handle; null when not signed in. */
			user: SessionUser | null;
		}
		interface Platform {
			env: {
				DB: D1Database;
				GROUP_ADDRESS: string;
				ORIGIN: string;
				AUTH_SECRET: string;
				AUTH_GOOGLE_ID: string;
				AUTH_GOOGLE_SECRET: string;
				BOOTSTRAP_ADMINS?: string;
				/** Resend API key for magic-link emails (optional; logs link locally if unset). */
				RESEND_API_KEY?: string;
				/** From address for magic-link emails, e.g. "The Block <login@yourdomain>". */
				MAIL_FROM?: string;
			};
			cf: CfProperties;
			ctx: ExecutionContext;
		}
	}
}

export {};
