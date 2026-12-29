import { act, renderHook } from '@testing-library/react-native';
import type { TextInput } from 'react-native';
import { useCurrentPasswordAsk } from './use-current-password-ask';

const mockSendCodeAloneRequest = jest.fn();

jest.mock('../../client/requests/auth', () => ({
	sendCodeAloneRequest: (email: string) => mockSendCodeAloneRequest(email)
}));

const CURRENT_ADDRESS = 'ruth@example.com';
const REQUIRED = { data: { code: 'CURRENT_PASSWORD_REQUIRED' }, response: { ok: false, status: 400 } };
const INVALID = { data: { code: 'CURRENT_PASSWORD_INVALID' }, response: { ok: false, status: 400 } };
const REFUSED = { data: {}, response: { ok: false, status: 400 } };
const SENT = { data: { status: 200 }, response: { ok: true, status: 200 } };

/** A refusal of an API that takes the e-mailed code. */
function refusalOver(code: string) {
	return { data: { code, acceptsEmailCode: true }, response: { ok: false, status: 400 } };
}

async function renderAsk() {
	const focus = jest.fn();
	const { result } = await renderHook(() => useCurrentPasswordAsk(CURRENT_ADDRESS));
	result.current.inputRef.current = { focus } as unknown as TextInput;
	return { result, focus };
}

describe('the current password a form asks for', () => {
	it('is asked for with the focus each time the API refuses over it', async () => {
		const { result, focus } = await renderAsk();
		expect(result.current.isAsked).toBe(false);

		await act(async () => {
			result.current.askAfter(REQUIRED);
		});
		expect(result.current).toMatchObject({ isAsked: true, problem: null });
		expect(focus).toHaveBeenCalledTimes(1);

		await act(async () => {
			result.current.askAfter(INVALID);
		});
		expect(result.current.problem).toBe('wrong');
		expect(focus).toHaveBeenCalledTimes(2);
	});

	it('leaves any other refusal alone while it was not asked for', async () => {
		const { result, focus } = await renderAsk();
		let mustStay = true;

		await act(async () => {
			mustStay = result.current.askAfter(REFUSED);
		});

		expect(mustStay).toBe(false);
		expect(result.current.isAsked).toBe(false);
		expect(focus).not.toHaveBeenCalled();
	});

	it('keeps nothing once forgotten', async () => {
		const { result } = await renderAsk();
		await act(async () => {
			result.current.askAfter(REQUIRED);
		});
		await act(async () => {
			result.current.type('typed-password');
		});
		expect(result.current.value).toBe('typed-password');

		await act(async () => {
			result.current.forget();
		});

		expect(result.current).toMatchObject({ isAsked: false, value: '', problem: null });
	});
});

describe('the e-mailed code in place of the current password', () => {
	beforeEach(() => mockSendCodeAloneRequest.mockReset());

	async function renderAskedBy(refusal: Parameters<ReturnType<typeof useCurrentPasswordAsk>['askAfter']>[0]) {
		const rendered = await renderAsk();
		await act(async () => {
			rendered.result.current.askAfter(refusal);
		});
		return rendered;
	}

	it('is no choice with an API that does not say it takes one', async () => {
		const { result } = await renderAskedBy(REQUIRED);

		expect(result.current).toMatchObject({ isAsked: true, hasChoice: false, usesEmailCode: false });
	});

	it('never keeps a typed password as the code, nor the code as the password', async () => {
		const { result } = await renderAskedBy(refusalOver('CURRENT_PASSWORD_REQUIRED'));
		expect(result.current).toMatchObject({ hasChoice: true, usesEmailCode: false });
		await act(async () => result.current.type('typed-password'));

		await act(async () => result.current.switchWay());
		expect(result.current).toMatchObject({ usesEmailCode: true, value: '' });
		expect(mockSendCodeAloneRequest).not.toHaveBeenCalled();

		await act(async () => result.current.type('AB12CD34'));
		await act(async () => result.current.switchWay());
		expect(result.current).toMatchObject({ usesEmailCode: false, value: '' });
	});

	it('is the only way for an account without a password, also after a wrong code', async () => {
		const { result } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));
		expect(result.current).toMatchObject({ hasChoice: false, usesEmailCode: true, problem: null });

		await act(async () => {
			result.current.askAfter(refusalOver('CURRENT_EMAIL_CODE_INVALID'));
		});

		expect(result.current).toMatchObject({ hasChoice: false, usesEmailCode: true, problem: 'wrong' });
	});

	it('leaves the way back to the password open after a wrong code', async () => {
		const { result } = await renderAskedBy(refusalOver('CURRENT_PASSWORD_REQUIRED'));
		await act(async () => result.current.switchWay());

		await act(async () => {
			result.current.askAfter(refusalOver('CURRENT_EMAIL_CODE_INVALID'));
		});

		expect(result.current).toMatchObject({ hasChoice: true, usesEmailCode: true, problem: 'wrong' });
	});

	it('empties the field for the new code and puts the focus in it', async () => {
		mockSendCodeAloneRequest.mockResolvedValue(SENT);
		const { result, focus } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));
		await act(async () => result.current.type('OLD1CODE'));
		focus.mockClear();

		await act(async () => result.current.sendEmailCode());

		expect(mockSendCodeAloneRequest.mock.calls).toEqual([[CURRENT_ADDRESS]]);
		expect(result.current).toMatchObject({ value: '', problem: null });
		expect(result.current.emailCode.isSent).toBe(true);
		expect(focus).toHaveBeenCalledTimes(1);
	});

	it('keeps the new code when it was typed before the answer about sending it', async () => {
		let answer: (sent: unknown) => void = () => undefined;
		mockSendCodeAloneRequest.mockReturnValue(new Promise((resolve) => (answer = resolve)));
		const { result } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));
		await act(async () => result.current.type('OLD1CODE'));
		await act(async () => {
			void result.current.sendEmailCode();
		});
		await act(async () => result.current.type('NEW1CODE'));

		await act(async () => answer(SENT));

		expect(result.current.value).toBe('NEW1CODE');
		expect(result.current.emailCode.isSent).toBe(true);
	});

	it.each([
		[429, 'tooMany'],
		[500, 'codeNotSent']
	])('says why no code went out after a %i', async (status, problem) => {
		mockSendCodeAloneRequest.mockResolvedValue({ data: {}, response: { ok: false, status } });
		const { result } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));

		await act(async () => result.current.sendEmailCode());

		expect(result.current.problem).toBe(problem);
		expect(result.current.emailCode.isSent).toBe(false);
	});

	it('starts again from the password once forgotten', async () => {
		mockSendCodeAloneRequest.mockResolvedValue(SENT);
		const { result } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));
		await act(async () => result.current.sendEmailCode());

		await act(async () => result.current.forget());

		expect(result.current).toMatchObject({ isAsked: false, usesEmailCode: false, hasChoice: false });
		expect(result.current.emailCode.isSent).toBe(false);
	});

	it('says when the request sent with it got no answer', async () => {
		const { result } = await renderAskedBy(refusalOver('CURRENT_EMAIL_CODE_REQUIRED'));
		let mustStay = false;

		await act(async () => {
			mustStay = result.current.askAfter(null);
		});

		expect(mustStay).toBe(true);
		expect(result.current.problem).toBe('notSent');
	});
});
