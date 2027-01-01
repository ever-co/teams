/** @jest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { getTextSizeCookie } from '@/core/lib/helpers/cookies';
import { TEXT_SIZE_ATTRIBUTE, textSizeCookieName } from '@/core/lib/utils/text-size';
import { readPublishedTextSize } from '@/core/lib/utils/text-size-store';
import { useStoredTextSizeSync, useTextSizePreference } from './use-text-size-preference';

const USER_ID = '44444444-4444-4444-8444-111111111111';

let mockUser: { id: string } | undefined;
let mockIsError = false;
const mockRefetch = jest.fn();

jest.mock('@/core/hooks/queries/user-user.query', () => ({
	useUserQuery: () => ({ data: mockUser, isError: mockIsError, refetch: mockRefetch })
}));

function clearCookies() {
	for (const entry of document.cookie.split(';')) {
		const name = entry.split('=')[0]?.trim();
		if (name) {
			document.cookie = `${name}=; Max-Age=0; Path=/`;
		}
	}
}

beforeEach(() => {
	mockUser = { id: USER_ID };
	mockIsError = false;
	clearCookies();
});

/** The store is module state: the first case runs while nothing has been published yet. */
describe('useTextSizePreference (#3758)', () => {
	it('reads the size the server rendered on <html> until a size is published', () => {
		document.documentElement.setAttribute(TEXT_SIZE_ATTRIBUTE, 'large');

		const { result } = renderHook(() => useTextSizePreference());

		expect(result.current.textSize).toBe('large');
	});

	it('applies a choice at once and keeps it for the account', () => {
		const { result } = renderHook(() => useTextSizePreference());

		let isKept = false;
		act(() => {
			isKept = result.current.changeTextSize('smaller');
		});

		expect(isKept).toBe(true);
		expect(result.current.textSize).toBe('smaller');
		expect(getTextSizeCookie(USER_ID)).toBe('smaller');
	});

	it('applies a choice but reports it was not kept when no account is known', () => {
		mockUser = undefined;
		const { result } = renderHook(() => useTextSizePreference());

		let isKept = true;
		act(() => {
			isKept = result.current.changeTextSize('larger');
		});

		expect(isKept).toBe(false);
		expect(result.current.textSize).toBe('larger');
		expect(document.cookie).toBe('');
	});

	it('is not ready while the account loads and failed once its read failed', () => {
		mockUser = undefined;
		const loading = renderHook(() => useTextSizePreference());
		expect(loading.result.current.isReady).toBe(false);
		expect(loading.result.current.hasFailed).toBe(false);

		mockIsError = true;
		const failed = renderHook(() => useTextSizePreference());
		expect(failed.result.current.hasFailed).toBe(true);
	});

	it('reads the account again on retry', () => {
		mockUser = undefined;
		mockIsError = true;
		const { result } = renderHook(() => useTextSizePreference());

		act(() => result.current.retry());

		expect(mockRefetch).toHaveBeenCalledTimes(1);
	});
});

describe('useStoredTextSizeSync (#3758)', () => {
	it('publishes the size the signed-in account chose', () => {
		document.cookie = `${textSizeCookieName(USER_ID)}=large; Path=/`;

		renderHook(() => useStoredTextSizeSync());

		expect(readPublishedTextSize()).toBe('large');
	});

	it('starts an account that chose nothing from the default', () => {
		renderHook(() => useStoredTextSizeSync());

		expect(readPublishedTextSize()).toBe('default');
	});

	it('leaves the size alone while nobody is signed in', () => {
		document.cookie = `${textSizeCookieName(USER_ID)}=large; Path=/`;
		renderHook(() => useStoredTextSizeSync());
		mockUser = undefined;

		renderHook(() => useStoredTextSizeSync());

		expect(readPublishedTextSize()).toBe('large');
	});
});
