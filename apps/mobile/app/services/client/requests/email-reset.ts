/* eslint-disable camelcase */
import { serverFetch } from '../fetch';

export function emailResetRequest({
	bearer_token,
	tenantId,
	email,
	currentPassword,
	currentEmailCode
}: {
	bearer_token: string | any;
	tenantId?: string;
	email: string;
	/** Only when the person typed it: Gauzy checks any current password it receives, and refuses an empty one. */
	currentPassword?: string;
	/** In place of the password: the sign-in code e-mailed to the address the account has now. It works once. */
	currentEmailCode?: string;
}) {
	return serverFetch<any>({
		path: `/email-reset/request-change-email`,
		method: 'POST',
		bearer_token,
		tenantId,
		body: { email, currentPassword, currentEmailCode }
	});
}

export function verifyChangemailRequest({
	bearer_token,
	tenantId,
	code
}: {
	bearer_token: string | any;
	tenantId?: string;
	code: string | number;
}) {
	return serverFetch<any>({
		path: `/email-reset/verify-change-email`,
		method: 'POST',
		bearer_token,
		tenantId,
		body: { code }
	});
}
