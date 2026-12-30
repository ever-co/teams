import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

jest.mock('@/core/lib/helpers/cookies', () => ({
	getAccessTokenCookie: () => null,
	getActiveTeamIdCookie: () => 'team-1',
	getOrganizationIdCookie: () => 'organization-1',
	getTenantIdCookie: () => 'tenant-1'
}));
jest.mock('@/core/lib/auth/handle-unauthorized', () => ({ handleUnauthorized: jest.fn() }));
jest.mock('@/core/services/logs/logger.service', () => ({ Logger: { getInstance: () => ({ debug: jest.fn() }) } }));
jest.mock('@/core/services/logs/logger-adapter.service', () => ({
	HttpLoggerAdapter: jest.fn().mockImplementation(() => ({ logError: jest.fn() }))
}));

import { APIService } from '@/core/services/client/api.service';
import { getAPI } from '@/core/services/client/axios';
import { accountChangeRefusalOf, currentPasswordProblemOf } from './current-password';

const GAUZY_URL = 'https://api.example.test';

function refusalOf(body: Record<string, unknown>) {
	return async (config: InternalAxiosRequestConfig) => {
		const response = { config, data: body, headers: {}, status: 400, statusText: 'Bad Request' } as AxiosResponse;
		throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
	};
}

/** Without a Gauzy address the service hands its requests to the client of the app's own routes. */
async function refusingClient(baseUrl: string, body: Record<string, unknown>): Promise<APIService> {
	const service = new APIService(baseUrl);
	const proxy = await getAPI();
	service.axiosInstance.defaults.adapter = refusalOf(body);
	proxy.axiosInstance.defaults.adapter = refusalOf(body);
	return service;
}

async function failureOf(client: APIService): Promise<unknown> {
	try {
		await client.put('/user/user-1', { hash: 'new-password' });
	} catch (failure) {
		return failure;
	}
	throw new Error('The request was not refused');
}

describe('currentPasswordProblemOf', () => {
	describe.each([
		['direct mode', GAUZY_URL],
		['proxy mode', '']
	])('in %s', (_mode, baseUrl) => {
		it.each([
			['CURRENT_PASSWORD_REQUIRED', 'missing'],
			['CURRENT_PASSWORD_INVALID', 'wrong']
		])('reads %s from the failure a form receives', async (code, problem) => {
			const body = { statusCode: 400, error: 'Bad Request', message: 'Refused', code };

			const client = await refusingClient(baseUrl, body);
			const failure = await failureOf(client);

			expect(currentPasswordProblemOf(failure)).toBe(problem);
		});

		it('leaves any other refusal to the form', async () => {
			const body = { statusCode: 400, message: 'The address is taken' };

			const client = await refusingClient(baseUrl, body);
			const failure = await failureOf(client);

			expect(failure).toMatchObject({ statusCode: 400 });
			expect(currentPasswordProblemOf(failure)).toBeNull();
		});
	});

	it('says nothing of a failure without a code', () => {
		expect(currentPasswordProblemOf(new Error('Network Error'))).toBeNull();
		expect(currentPasswordProblemOf(undefined)).toBeNull();
	});
});

describe('accountChangeRefusalOf', () => {
	describe.each([
		['direct mode', GAUZY_URL],
		['proxy mode', '']
	])('in %s', (_mode, baseUrl) => {
		it.each([
			['CURRENT_PASSWORD_REQUIRED', 'password', 'missing'],
			['CURRENT_PASSWORD_INVALID', 'password', 'wrong'],
			['CURRENT_EMAIL_CODE_REQUIRED', 'code', 'missing'],
			['CURRENT_EMAIL_CODE_INVALID', 'code', 'wrong']
		])('reads the proof %s asks for, and that a code is accepted', async (code, proof, problem) => {
			const body = { statusCode: 400, message: 'Refused', code, acceptsEmailCode: true };

			const client = await refusingClient(baseUrl, body);
			const failure = await failureOf(client);

			expect(accountChangeRefusalOf(failure)).toEqual({ proof, problem, acceptsEmailCode: true });
		});

		it('reads that an older API takes no code', async () => {
			const body = { statusCode: 400, message: 'Refused', code: 'CURRENT_PASSWORD_REQUIRED' };

			const client = await refusingClient(baseUrl, body);
			const failure = await failureOf(client);

			expect(accountChangeRefusalOf(failure)).toEqual({
				proof: 'password',
				problem: 'missing',
				acceptsEmailCode: false
			});
		});
	});

	it('says nothing of any other failure', () => {
		expect(accountChangeRefusalOf({ response: { status: 409, data: { statusCode: 409 } } })).toBeNull();
		expect(accountChangeRefusalOf(new Error('Network Error'))).toBeNull();
		expect(accountChangeRefusalOf(undefined)).toBeNull();
	});
});
