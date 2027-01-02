/** @jest-environment jsdom */
/**
 * #3476: a member presses Start with no task. Gauzy leaves the require-task switch to its clients, so the web alone
 * holds the start back: it goes without a task only for an organization read with the switch off.
 */
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createStore, Provider } from 'jotai';
import type { PropsWithChildren } from 'react';
import { toast } from 'sonner';

import { activeTeamIdState, activeTeamTaskState, organizationTeamsState, timerStatusState } from '@/core/stores';
import { activeTeamDetailLoadingState } from '@/core/stores/teams/organization-team';
import { currentOrganizationState } from '@/core/stores/user/user-organizations';
import { ETimeLogSource } from '@/core/types/generics/enums/timer';
import { useTimerApi } from './use-timer-api';

const TEAM = 'team-1';

interface StartBody {
	taskId?: string;
	projectId?: string | null;
	isBillable: boolean;
}

interface StartAnswer {
	data: {
		running: boolean;
		lastLog: { id: string; source: ETimeLogSource; organizationTeamId: string; description: string | null };
	};
}

const mockStartTimer = jest.fn<Promise<StartAnswer>, [StartBody]>();

const mockUser = {
	id: 'user-1',
	tenantId: 'tenant-1',
	isEmailVerified: true,
	employee: {
		id: 'employee-1',
		userId: 'user-1',
		organizationId: 'org-1',
		tenantId: 'tenant-1',
		isTrackingTime: false
	}
};
const mockRefreshUserData = jest.fn(async () => mockUser);
const mockTranslate = (key: string) => key;
const mockPlans = { myDailyPlans: { items: [] }, isSuccess: true };
const mockTaskStatuses = { taskStatuses: [] };
const mockTasksState = { setActiveTask: jest.fn(), isUpdatingActiveTask: false };
const mockEmployeeTeams = { updateOrganizationTeamEmployeeActiveTask: jest.fn(async () => undefined) };
const mockUpdateTask = { updateTask: jest.fn() };
const mockResolveBillable = jest.fn(async () => false);

jest.mock('next/navigation', () => ({ usePathname: () => '/' }));
jest.mock('next-intl', () => ({ useTranslations: () => mockTranslate, useLocale: () => 'en' }));
jest.mock('sonner', () => ({ toast: { info: jest.fn(), warning: jest.fn(), error: jest.fn() } }));
jest.mock('@/core/services/client/api/timers', () => ({
	timerService: {
		getTimerStatus: async () => ({ data: { running: false, lastLog: null } }),
		getLastTimerLog: async () => ({ data: [] }),
		syncTimer: async () => ({ data: null }),
		stopTimer: jest.fn(),
		startTimer: (body: StartBody) => mockStartTimer(body)
	}
}));
jest.mock('@/core/hooks/auth/use-authenticate-user', () => ({
	useAuthenticateUser: () => ({ user: mockUser, $user: { current: mockUser }, refreshUserData: mockRefreshUserData })
}));
jest.mock('@/core/hooks/daily-plans/use-my-daily-plans', () => ({ useMyDailyPlans: () => mockPlans }));
jest.mock('@/core/hooks/organizations/teams/use-organization-teams-employee', () => ({
	useOrganizationEmployeeTeams: () => mockEmployeeTeams
}));
jest.mock('@/core/hooks/organizations/teams/use-team-tasks-state', () => ({ useTeamTasksState: () => mockTasksState }));
jest.mock('@/core/hooks/organizations/teams/use-update-task', () => ({ useUpdateTask: () => mockUpdateTask }));
jest.mock('@/core/hooks/tasks/use-task-statuses-query', () => ({ useTaskStatusesQuery: () => mockTaskStatuses }));
jest.mock('./use-timer-billable', () => ({ useResolveTimerBillable: () => mockResolveBillable }));

const STARTED: StartAnswer = {
	data: {
		running: true,
		lastLog: { id: 'log-1', source: ETimeLogSource.TEAMS, organizationTeamId: TEAM, description: null }
	}
};

/** Start is pressed with no active task and no task named, for an organization with the given switch. */
async function pressStartWithoutTask(
	organization: { requireTask?: boolean } | null,
	isTeamDetailLoading = false,
	duringProjectRead?: (store: ReturnType<typeof createStore>) => void
) {
	const store = createStore();
	store.set(organizationTeamsState, [{ id: TEAM, name: TEAM, members: [], projects: [] }] as never);
	store.set(activeTeamIdState, TEAM);
	store.set(activeTeamTaskState, null);
	store.set(activeTeamDetailLoadingState, isTeamDetailLoading);
	store.set(timerStatusState, { running: false, lastLog: null } as never);
	store.set(currentOrganizationState, organization as never);
	mockResolveBillable.mockImplementationOnce(async () => {
		duringProjectRead?.(store);
		return false;
	});
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const wrapper = ({ children }: PropsWithChildren) => (
		<QueryClientProvider client={queryClient}>
			<Provider store={store}>{children}</Provider>
		</QueryClientProvider>
	);
	const { result } = renderHook(() => useTimerApi({ updateLocalTimerStatus: jest.fn(), firstLoad: false }), {
		wrapper
	});

	let outcome: unknown;
	await act(async () => {
		outcome = await result.current.startTimer();
	});
	return outcome;
}

describe('a start with no task (#3476)', () => {
	beforeEach(() => {
		mockStartTimer.mockReset();
		mockResolveBillable.mockReset();
		mockResolveBillable.mockResolvedValue(false);
		mockStartTimer.mockResolvedValue(STARTED);
		jest.mocked(toast.warning).mockClear();
	});

	it('goes without a task when the organization does not require one', async () => {
		const outcome = await pressStartWithoutTask({ requireTask: false });

		expect(outcome).toBe('started');
		expect(mockStartTimer).toHaveBeenCalledTimes(1);
		const [sentBody] = mockStartTimer.mock.calls[0];
		expect(sentBody.taskId).toBeUndefined();
		expect(toast.warning).not.toHaveBeenCalledWith('toasts.timer.NO_TASK', expect.anything());
	});

	it('asks for a task when the organization requires one', async () => {
		const outcome = await pressStartWithoutTask({ requireTask: true });

		expect(outcome).toBe('blocked');
		expect(mockStartTimer).not.toHaveBeenCalled();
		expect(toast.warning).toHaveBeenCalledWith('toasts.timer.NO_TASK', { id: 'timer-no-task' });
	});

	it('does not go without a task while the active task may still arrive', async () => {
		const outcome = await pressStartWithoutTask({ requireTask: false }, true);

		expect(outcome).toBe('blocked');
		expect(mockStartTimer).not.toHaveBeenCalled();
	});

	it('does not go without a task when the organization comes back requiring one while the project is read', async () => {
		const outcome = await pressStartWithoutTask({ requireTask: false }, false, (store) =>
			store.set(currentOrganizationState, { requireTask: true } as never)
		);

		expect(outcome).toBe('blocked');
		expect(mockStartTimer).not.toHaveBeenCalled();
		expect(toast.warning).toHaveBeenCalledWith('toasts.timer.NO_TASK', { id: 'timer-no-task' });
	});

	it.each([
		['the organization is not read yet', null],
		['the organization has no require-task switch', {}]
	])('asks for a task while %s', async (_case, organization) => {
		const outcome = await pressStartWithoutTask(organization);

		expect(outcome).toBe('blocked');
		expect(mockStartTimer).not.toHaveBeenCalled();
		expect(toast.warning).toHaveBeenCalledWith('toasts.timer.NO_TASK', { id: 'timer-no-task' });
	});
});
