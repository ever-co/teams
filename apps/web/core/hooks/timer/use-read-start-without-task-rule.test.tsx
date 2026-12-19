/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { ReactNode } from 'react';

import { activeTeamTaskState, timerStatusState } from '@/core/stores';
import { useReadStartWithoutTaskRule } from './use-read-start-without-task-rule';

const mockReadOrganization = jest.fn();

jest.mock('@/core/hooks/auth/use-current-organization', () => ({
	useGetCurrentOrganization: (options: { enabled: boolean }) => mockReadOrganization(options)
}));

interface TimerSituation {
	timerStatus: { running: boolean } | null;
	activeTeamTask: { id: string } | null;
}

function organizationReadFor({ timerStatus, activeTeamTask }: TimerSituation) {
	const store = createStore();
	store.set(timerStatusState, timerStatus as never);
	store.set(activeTeamTaskState, activeTeamTask as never);
	const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
	renderHook(() => useReadStartWithoutTaskRule(), { wrapper });
	return mockReadOrganization.mock.calls[0][0];
}

describe('useReadStartWithoutTaskRule', () => {
	beforeEach(() => {
		mockReadOrganization.mockClear();
	});

	it('reads the organization for a stopped timer with no active task', () => {
		const read = organizationReadFor({ timerStatus: { running: false }, activeTeamTask: null });

		expect(read).toEqual({ enabled: true });
	});

	it.each([
		['the timer is not read yet', { timerStatus: null, activeTeamTask: null }],
		['a task is active', { timerStatus: { running: false }, activeTeamTask: { id: 'task-1' } }],
		['the timer runs', { timerStatus: { running: true }, activeTeamTask: null }]
	])('does not read it while %s', (_case, situation) => {
		const read = organizationReadFor(situation);

		expect(read).toEqual({ enabled: false });
	});
});
