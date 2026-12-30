import { SIGN_IN_CALLBACK_PATH } from '@/core/constants/config/constants';
import { authFormValidate } from '@/core/lib/helpers/validations';
import { gauzyErrorResponse } from '@/core/services/server/gauzy-error-response';
import { signInCodeAloneRequest, signInEmailRequest } from '@/core/services/server/requests';
import { appPublicOrigin } from '@/core/services/server/requests/account-deletion';
import { NextResponse } from 'next/server';

const TOO_MANY_REQUESTS = 429;

/** Gauzy's answer when codes were asked for too often, `null` for any other refusal. */
async function tooManyRequestsOf(error: unknown): Promise<NextResponse | null> {
	const refusal = await gauzyErrorResponse(error, 'The code was not sent.');
	if (refusal.status !== TOO_MANY_REQUESTS) {
		return null;
	}
	return refusal;
}

export async function POST(req: Request) {
	// The link of the e-mail opens this app's sign-in page, on the origin this deployment is configured with and never
	// on the request's own: that one can be an internal address behind a reverse proxy, or a host the caller named,
	// and the link carries a code that signs the person in. Without a configured origin no page is named, and Gauzy
	// keeps its own link.
	const origin = appPublicOrigin();
	const callbackUrl = origin ? `${origin}${SIGN_IN_CALLBACK_PATH}` : undefined;

	const body = (await req.json()) as unknown as { email: string; codeOnly?: boolean };

	const { errors, valid: formValid } = authFormValidate(['email'], body as any);

	if (!formValid) {
		return NextResponse.json({ errors }, { status: 400 });
	}

	let requestCode = signInEmailRequest;
	if (body.codeOnly === true) {
		requestCode = signInCodeAloneRequest;
	}

	try {
		const codeSendRes = await requestCode(body.email, callbackUrl);
		return NextResponse.json(codeSendRes.data);
	} catch (error) {
		const tooManyRequests = await tooManyRequestsOf(error);
		if (tooManyRequests) {
			return tooManyRequests;
		}
	}

	return NextResponse.json(
		{
			errors: {
				email: "We couldn't find any account associated to this email"
			}
		},
		{ status: 400 }
	);
}
