import { act, renderHook } from '@testing-library/react-native';
import type { TextInput } from 'react-native';
import { useCurrentPasswordAsk } from './use-current-password-ask';

const REQUIRED = { data: { code: 'CURRENT_PASSWORD_REQUIRED' }, response: { ok: false, status: 400 } };
const INVALID = { data: { code: 'CURRENT_PASSWORD_INVALID' }, response: { ok: false, status: 400 } };
const REFUSED = { data: {}, response: { ok: false, status: 400 } };

async function renderAsk() {
	const focus = jest.fn();
	const { result } = await renderHook(() => useCurrentPasswordAsk());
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
