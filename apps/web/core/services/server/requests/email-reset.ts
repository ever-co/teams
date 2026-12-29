import { serverFetch } from '../fetch';

export function emailResetRequest({
	bearer_token,
	tenantId,
	email,
	currentPassword
}: {
	bearer_token: string | any;
	tenantId?: string;
	email: string;
	/** Sent only when the person typed it: left out of the body otherwise. */
	currentPassword?: string;
}) {
	return serverFetch<any>({
		path: `/email-reset/request-change-email`,
		method: 'POST',
		bearer_token,
		tenantId,
		body: { email, currentPassword }
	});
}

export function verifyChangemailRequest({
	bearer_token,
	tenantId,
	code
}: {
	bearer_token: string | any;
	tenantId?: string;
	code: string;
}) {
	return serverFetch<any>({
		path: `/email-reset/verify-change-email`,
		method: 'POST',
		bearer_token,
		tenantId,
		body: { code }
	});
}
