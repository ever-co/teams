/** @jest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { publishTextSize } from '@/core/lib/utils/text-size-store';
import { useAppliedTextSize } from './use-text-size-preference';

jest.mock('@/core/hooks/queries/user-user.query', () => ({
	useUserQuery: () => ({ data: undefined, isError: false, refetch: jest.fn() })
}));

/** The store is module state: the cases run in order, from nothing published to something published. */
describe('useAppliedTextSize, the size <html> carries (#3758)', () => {
	it('keeps the size the server rendered until this tab publishes one', () => {
		const { result } = renderHook(() => useAppliedTextSize('large'));

		expect(result.current).toBe('large');
	});

	it('follows the size this tab publishes', () => {
		const { result } = renderHook(() => useAppliedTextSize('large'));

		act(() => publishTextSize('smaller'));

		expect(result.current).toBe('smaller');
	});

	it('ignores an older size the server hands back after the tab chose one', () => {
		publishTextSize('larger');

		const { result, rerender } = renderHook(({ fromServer }) => useAppliedTextSize(fromServer), {
			initialProps: { fromServer: 'default' as const }
		});
		rerender({ fromServer: 'default' });

		expect(result.current).toBe('larger');
	});
});
