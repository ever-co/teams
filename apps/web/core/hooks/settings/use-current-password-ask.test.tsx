/** @jest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { useCurrentPasswordAsk } from './use-current-password-ask';

function refusal(code: string, acceptsEmailCode?: boolean) {
	return { response: { status: 400, data: { statusCode: 400, code, acceptsEmailCode } } };
}

function askedAfter(failure: unknown) {
	const hook = renderHook(() => useCurrentPasswordAsk());
	act(() => {
		hook.result.current.askAfter(failure);
	});
	return hook.result;
}

type PendingSend = ReturnType<typeof pendingSend>;

/** An e-mail still on its way: the test decides how sending it ends. */
function pendingSend() {
	let succeed: () => void = () => undefined;
	let fail: () => void = () => undefined;
	const promise = new Promise<void>((resolve, reject) => {
		succeed = resolve;
		fail = () => reject(new Error('Not sent'));
	});
	return { promise, succeed: () => succeed(), fail: () => fail() };
}

const sendChange = jest.fn((...proof: unknown[]) => Promise.resolve(proof));

describe('useCurrentPasswordAsk', () => {
	beforeEach(() => sendChange.mockClear());

	it('adds no proof before the API asks for one', async () => {
		const { result } = renderHook(() => useCurrentPasswordAsk());

		await result.current.sendWithProof(sendChange);

		expect(sendChange.mock.calls).toEqual([[]]);
	});

	it('leaves any other failure to the form', () => {
		const { result } = renderHook(() => useCurrentPasswordAsk());

		expect(result.current.askAfter({ response: { status: 429, data: { statusCode: 429 } } })).toBe(false);
		expect(result.current.isAsked).toBe(false);
	});

	it('offers no code where the API does not say it takes one', () => {
		const result = askedAfter(refusal('CURRENT_PASSWORD_REQUIRED'));

		expect(result.current.proof).toBe('password');
		expect(result.current.canSwitch).toBe(false);
	});

	it('sends the proof shown, never both', async () => {
		const result = askedAfter(refusal('CURRENT_PASSWORD_REQUIRED', true));
		act(() => result.current.type('typed-password'));
		act(() => result.current.switchTo('code'));
		act(() => result.current.typeCode(' abcd1234 '));

		await result.current.sendWithProof(sendChange);
		act(() => result.current.switchTo('password'));
		await result.current.sendWithProof(sendChange);

		expect(sendChange.mock.calls).toEqual([[undefined, 'ABCD1234'], ['typed-password']]);
	});

	it('asks an account without a password for the code only', () => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));

		expect(result.current.proof).toBe('code');
		expect(result.current.problem).toBeNull();
		expect(result.current.canSwitch).toBe(false);
	});

	it('keeps the way back to the password after a wrong code, for an account that has one', () => {
		const result = askedAfter(refusal('CURRENT_PASSWORD_REQUIRED', true));
		act(() => result.current.switchTo('code'));

		act(() => {
			result.current.askAfter(refusal('CURRENT_EMAIL_CODE_INVALID', true));
		});

		expect(result.current.proof).toBe('code');
		expect(result.current.problem).toBe('wrong');
		expect(result.current.canSwitch).toBe(true);
	});

	it('gives no way back after a wrong code to an account without a password', () => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));

		act(() => {
			result.current.askAfter(refusal('CURRENT_EMAIL_CODE_INVALID', true));
		});

		expect(result.current.canSwitch).toBe(false);
	});

	it('waits for a code made of spaces only', () => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		act(() => result.current.typeCode('   '));

		let mustWait = false;
		act(() => {
			mustWait = result.current.askIfEmpty();
		});

		expect(mustWait).toBe(true);
		expect(result.current.problem).toBe('missing');
	});

	it('forgets the code, that one was sent and the proof picked', async () => {
		const result = askedAfter(refusal('CURRENT_PASSWORD_REQUIRED', true));
		act(() => result.current.switchTo('code'));
		await act(async () => {
			await result.current.sendCode(() => Promise.resolve());
		});
		act(() => result.current.typeCode('ABCD1234'));
		expect(result.current.isCodeSent).toBe(true);

		act(() => result.current.forget());

		expect(result.current).toMatchObject({ isAsked: false, proof: 'password', code: '', isCodeSent: false });
	});

	it('opens nothing when the code goes out after the change was given up', async () => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		let answer: () => void = () => undefined;
		const sending = new Promise<void>((resolve) => {
			answer = resolve;
		});
		act(() => {
			void result.current.sendCode(() => sending);
		});
		act(() => result.current.forget());

		await act(async () => {
			answer();
			await sending;
		});

		expect(result.current.isAsked).toBe(false);
	});

	it.each([
		{ ending: 'goes out', settle: (sending: PendingSend) => sending.succeed() },
		{ ending: 'fails', settle: (sending: PendingSend) => sending.fail() }
	])('shows nothing in the next change when a code asked for in the last one $ending', async ({ settle }) => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		const sending = pendingSend();
		act(() => {
			void result.current.sendCode(() => sending.promise);
		});
		act(() => result.current.forget());
		act(() => {
			result.current.askAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		});
		expect(result.current.isSendingCode).toBe(false);

		await act(async () => settle(sending));

		expect(result.current).toMatchObject({ isCodeSent: false, isSendingCode: false, sendFailure: null });
	});

	it('keeps showing the code asked for now while an older one ends', async () => {
		const result = askedAfter(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		const older = pendingSend();
		act(() => {
			void result.current.sendCode(() => older.promise);
		});
		act(() => result.current.forget());
		act(() => {
			void result.current.sendCode(() => pendingSend().promise);
		});

		await act(async () => older.succeed());

		expect(result.current).toMatchObject({ isCodeSent: false, isSendingCode: true });
	});
});
