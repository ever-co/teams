/** @jest-environment jsdom */
/**
 * Start waits for the member's own task (active-task-pending.ts). A task the team's list does not hold is read by its
 * id here, and only the end of that read lets a start go without a task.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createStore, Provider } from 'jotai';
import type { PropsWithChildren } from 'react';

import { activeTeamTaskState } from '@/core/stores';
import { organizationTeamsState } from '@/core/stores/teams/organization-team';
import { isActiveTaskPendingState } from '@/core/stores/timer/active-task-pending';
import { userState } from '@/core/stores/user/user';
import { useActiveTeamTask } from './use-active-team-task';

const USER_ID = 'user-1';
const TASK_ID = 'task-1';

const mockGetTaskById = jest.fn();
const mockUser = { id: USER_ID };

jest.mock('@/core/services/client/api', () => ({
	taskService: { getTaskById: (id: string) => mockGetTaskById(id) }
}));
jest.mock('@/core/hooks/queries/user-user.query', () => ({
	useUserQuery: () => ({ data: mockUser, isLoading: false })
}));

/** The task card is mounted for a member whose own task the team's list does not hold. */
function mountCard() {
	const store = createStore();
	const member = { id: 'member-1', activeTaskId: TASK_ID, employee: { userId: USER_ID } };
	store.set(userState, { id: USER_ID } as never);
	store.set(organizationTeamsState, [{ id: 'team-1', name: 'Team', members: [member] }] as never);
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const wrapper = ({ children }: PropsWithChildren) => (
		<QueryClientProvider client={queryClient}>
			<Provider store={store}>{children}</Provider>
		</QueryClientProvider>
	);
	return { store, ...renderHook(() => useActiveTeamTask(), { wrapper }) };
}

describe('the read of a task the list does not hold', () => {
	beforeEach(() => mockGetTaskById.mockReset());

	it('keeps the task pending when the card goes before the read has ended', async () => {
		mockGetTaskById.mockReturnValue(new Promise(() => undefined));
		const { store, unmount } = mountCard();
		await waitFor(() => expect(mockGetTaskById).toHaveBeenCalledWith(TASK_ID));

		unmount();

		expect(store.get(isActiveTaskPendingState)).toBe(true);
	});

	it('ends the wait when the task cannot be read, also after the card is gone', async () => {
		mockGetTaskById.mockRejectedValue(new Error('Not found'));
		const { store, unmount } = mountCard();
		await waitFor(() => expect(store.get(isActiveTaskPendingState)).toBe(false));

		unmount();

		expect(store.get(activeTeamTaskState)).toBeNull();
		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});

	it('makes the task the active one when the member still has it', async () => {
		const task = { id: TASK_ID, teams: [{ id: 'team-1' }], members: [{ userId: USER_ID }] };
		mockGetTaskById.mockResolvedValue(task);
		const { store } = mountCard();

		await waitFor(() => expect(store.get(activeTeamTaskState)).toEqual(task));

		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});
});
