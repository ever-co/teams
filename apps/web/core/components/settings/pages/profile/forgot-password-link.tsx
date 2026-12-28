'use client';

import { type ReactNode } from 'react';
import NextLink from 'next/link';

const FORGOT_PASSWORD_PATH = '/auth/forgot-password';

const TEXT_LINK =
	'rounded-sm font-medium text-foreground underline decoration-foreground/25 underline-offset-2 outline-none transition-colors hover:decoration-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50';

/** The words of a sentence that open "Forgot password", which mails one link per workspace of the address. */
export function ForgotPasswordLink({ children }: Readonly<{ children: ReactNode }>) {
	return (
		<NextLink href={FORGOT_PASSWORD_PATH} className={TEXT_LINK}>
			{children}
		</NextLink>
	);
}
