/**
 * @jest-environment jsdom
 */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useTermsUpdateNotice } from './use-terms-update-notice';

const mockService = { pending: jest.fn(), markSeen: jest.fn(), accept: jest.fn() };
let mockUser: { id: string; createdAt?: Date } | undefined;
let mockToken: string | null;

jest.mock('next-intl', () => ({ useLocale: () => 'de' }));
jest.mock('@/core/services/client/api/terms/terms.service', () => ({
	termsService: {
		pending: (...args: unknown[]) => mockService.pending(...args),
		markSeen: (...args: unknown[]) => mockService.markSeen(...args),
		accept: (...args: unknown[]) => mockService.accept(...args)
	}
}));
jest.mock('@/core/hooks/queries/user-user.query', () => ({ useUserQuery: () => ({ data: mockUser }) }));
jest.mock('@/core/hooks/auth/use-reactive-access-token-cookie', () => ({
	useReactiveAccessTokenCookie: () => mockToken
}));

const UPDATE = { version: '9.0.0', publishedOn: '2027-01-01', changesUrl: 'https://example.com/what-changes' };
const TERMS = {
	documentId: 'tos:ever-teams',
	version: '9.0.0',
	sha256: 'a'.repeat(64),
	locale: 'de',
	firstSeenAt: null,
	appliesFrom: null
};
const DAY = 24 * 60 * 60 * 1000;
const NOON = Date.parse('2027-01-10T12:00:00.000Z');

/** A page of the app: every call stands for one page load, with nothing kept in memory from the last one. */
function openPage() {
	const client = new QueryClient();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	return renderHook(() => useTermsUpdateNotice(UPDATE), { wrapper }).result;
}

async function openPageWithNotice() {
	const result = openPage();
	await waitFor(() => expect(result.current).not.toBeNull());
	return result;
}

beforeEach(() => {
	jest.useFakeTimers({
		now: NOON,
		doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask', 'nextTick', 'setImmediate']
	});
	window.localStorage.clear();
	mockUser = { id: 'marie', createdAt: new Date('2026-10-01T10:00:00.000Z') };
	mockToken = 'token';
	mockService.pending.mockReset().mockResolvedValue(TERMS);
	mockService.markSeen.mockReset().mockResolvedValue({ firstSeenAt: '2027-01-10T12:00:00.000Z', appliesFrom: null });
	mockService.accept.mockReset().mockResolvedValue(undefined);
});

afterEach(() => jest.useRealTimers());

describe('useTermsUpdateNotice', () => {
	it('tells a person whose account is older than the new Terms, with the day they apply', async () => {
		const result = await openPageWithNotice();

		expect(mockService.pending).toHaveBeenCalledWith('9.0.0', 'de', expect.anything());
		expect(result.current?.appliesFrom.toISOString().slice(0, 10)).toBe('2027-02-09');
		expect(result.current?.isSeenOnFile).toBe(false);
	});

	it.each([
		[
			'an account opened under the new Terms',
			() => (mockUser = { id: 'tomas', createdAt: new Date('2027-01-05') })
		],
		['a visitor without a session', () => (mockToken = null)],
		['a person not loaded yet', () => (mockUser = undefined)]
	])('asks the API nothing for %s', async (_label, arrange) => {
		arrange();
		const result = openPage();
		await act(async () => undefined);

		expect(result.current).toBeNull();
		expect(mockService.pending).not.toHaveBeenCalled();
	});

	it('shows nothing when there is nothing to accept', async () => {
		mockService.pending.mockResolvedValue(null);
		const result = openPage();
		await waitFor(() => expect(mockService.pending).toHaveBeenCalled());
		await act(async () => undefined);

		expect(result.current).toBeNull();
	});

	it('ends with the acceptance', async () => {
		const result = await openPageWithNotice();
		act(() => result.current?.accept());

		await waitFor(() => expect(result.current).toBeNull());
		expect(mockService.accept.mock.calls[0][0]).toEqual(TERMS);
	});

	it('stays when the acceptance was not recorded, and can be tried again', async () => {
		mockService.accept.mockRejectedValueOnce(new Error('offline'));
		const result = await openPageWithNotice();
		act(() => result.current?.accept());
		await waitFor(() => expect(result.current?.hasFailed).toBe(true));

		act(() => result.current?.accept());
		await waitFor(() => expect(result.current).toBeNull());
	});

	it('stays away for three days after Later, and accepts nothing', async () => {
		const result = await openPageWithNotice();
		act(() => result.current?.putOff());
		await waitFor(() => expect(result.current).toBeNull());
		expect(mockService.accept).not.toHaveBeenCalled();

		jest.setSystemTime(NOON + 3 * DAY - 1000);
		const nextPage = openPage();
		await waitFor(() => expect(mockService.pending).toHaveBeenCalledTimes(2));
		await act(async () => undefined);
		expect(nextPage.current).toBeNull();

		jest.setSystemTime(NOON + 3 * DAY);
		await openPageWithNotice();
	});

	it('keeps Later to the person who chose it', async () => {
		const result = await openPageWithNotice();
		act(() => result.current?.putOff());

		mockUser = { id: 'tomas' };
		await openPageWithNotice();
	});

	it('goes away after Later in a browser that stores nothing', async () => {
		const blocked = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('blocked');
		});
		const result = await openPageWithNotice();
		act(() => result.current?.putOff());

		await waitFor(() => expect(result.current).toBeNull());
		blocked.mockRestore();
	});

	it('knows the first showing is on file once it was reported', async () => {
		const result = await openPageWithNotice();
		act(() => result.current?.reportSeen());

		await waitFor(() => expect(result.current?.isSeenOnFile).toBe(true));
		expect(result.current?.appliesFrom.toISOString().slice(0, 10)).toBe('2027-02-09');
	});

	it('keeps the notice when the first showing could not be reported', async () => {
		mockService.markSeen.mockRejectedValue(new Error('400'));
		const result = await openPageWithNotice();
		await act(async () => result.current?.reportSeen());

		expect(result.current?.isSeenOnFile).toBe(false);
		expect(result.current?.hasFailed).toBe(false);
	});
});
