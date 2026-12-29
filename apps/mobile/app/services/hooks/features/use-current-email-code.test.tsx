import { act, renderHook } from '@testing-library/react-native';
import { useCurrentEmailCode } from './use-current-email-code';

const mockSendCodeAloneRequest = jest.fn();

jest.mock('../../client/requests/auth', () => ({
	sendCodeAloneRequest: (email: string) => mockSendCodeAloneRequest(email)
}));

const ADDRESS = 'ruth@example.com';
const ACCEPTED = { data: { status: 200 }, response: { ok: true, status: 200 } };

function refusal(status: number) {
	return { data: { statusCode: status }, response: { ok: false, status } };
}

async function renderCode() {
	const { result } = await renderHook(() => useCurrentEmailCode(ADDRESS));
	const send = async () => {
		let outcome: string | undefined;
		await act(async () => {
			outcome = await result.current.send();
		});
		return outcome;
	};
	return { result, send };
}

describe('the code e-mailed to the current address', () => {
	beforeEach(() => mockSendCodeAloneRequest.mockReset());

	it('goes out only when asked for', async () => {
		mockSendCodeAloneRequest.mockResolvedValue(ACCEPTED);
		const { result, send } = await renderCode();
		expect(mockSendCodeAloneRequest).not.toHaveBeenCalled();
		expect(result.current.isSent).toBe(false);

		expect(await send()).toBe('sent');

		expect(mockSendCodeAloneRequest.mock.calls).toEqual([[ADDRESS]]);
		expect(result.current).toMatchObject({ isSending: false, isSent: true });
	});

	it('keeps the code already sent when another one is refused', async () => {
		mockSendCodeAloneRequest.mockResolvedValueOnce(ACCEPTED).mockResolvedValueOnce(refusal(429));
		const { result, send } = await renderCode();
		await send();

		expect(await send()).toBe('tooMany');

		expect(result.current).toMatchObject({ isSending: false, isSent: true });
	});

	it('is told as not sent when the request is refused or gets no answer', async () => {
		mockSendCodeAloneRequest.mockResolvedValueOnce(refusal(500)).mockRejectedValueOnce(new Error('offline'));
		const { result, send } = await renderCode();

		expect(await send()).toBe('notSent');
		expect(await send()).toBe('notSent');

		expect(result.current).toMatchObject({ isSending: false, isSent: false });
	});

	it('leaves a form closed in the meantime alone', async () => {
		let answer: (value: unknown) => void = () => undefined;
		mockSendCodeAloneRequest.mockReturnValue(new Promise((resolve) => (answer = resolve)));
		const { result } = await renderCode();
		let outcome: Promise<string> | undefined;
		await act(async () => {
			outcome = result.current.send();
		});
		expect(result.current.isSending).toBe(true);

		await act(async () => result.current.forget());
		await act(async () => answer(ACCEPTED));

		expect(await outcome).toBe('closed');
		expect(result.current).toMatchObject({ isSending: false, isSent: false });
	});
});
