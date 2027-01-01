/** @jest-environment jsdom */
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { activityTypeState } from '@/core/stores/timer/activity-type';
import { timeSlotsState } from '@/core/stores/timer/time-slot';
import { useOptimizedActivityTabs } from './use-optimized-activity-tabs';

const mockGetSlots = jest.fn();
const mockDeleteSlots = jest.fn();
const mockUser = {
	tenantId: 'tenant',
	employee: { id: 'manager', organizationId: 'org' },
	role: { name: 'MANAGER' }
};

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../auth', () => ({ useAuthenticateUser: () => ({ user: mockUser, isTeamManager: true }) }));
jest.mock('@/core/hooks/roles/use-my-role-permissions-query', () => ({
	useMyRolePermissionsQuery: () => ({ myPermissions: ['CHANGE_SELECTED_EMPLOYEE'] })
}));
jest.mock('@/core/services/client/api/timesheets/statistic.service', () => ({
	statisticsService: { getTimeSlotsStatistics: (params: unknown) => mockGetSlots(params) }
}));
jest.mock('@/core/services/client/api/timesheets/time-slot.service', () => ({
	timeSlotService: { deleteTimeSlots: (params: unknown) => mockDeleteSlots(params) }
}));
jest.mock('./use-time-daily-activity', () => ({
	useTimeDailyActivity: () => ({ visitedApps: [], visitedSites: [], loading: false })
}));
jest.mock('@/core/hooks/users', () => ({ useUserSelectedPage: () => ({}) }));
jest.mock('@/core/hooks/tasks/use-task-filter', () => ({ useTaskFilter: () => ({ tasksFiltered: [] }) }));

type Slots = ReturnType<typeof timeSlotsState.read>;

let serverSlots: Record<string, Slots>;

function slot(id: string, employeeId: string) {
	return { id, employeeId, startedAt: new Date('2027-01-01T10:00:00Z') };
}

function selected(employeeId: string) {
	return { type: 'DATE', member: { employeeId } } as ReturnType<typeof activityTypeState.read>;
}

function openTab({ member, alreadyLoaded = [] }: { member: string; alreadyLoaded?: Slots }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const store = createStore();
	store.set(activityTypeState, selected(member));
	store.set(timeSlotsState, alreadyLoaded);
	const view = renderHook(() => useOptimizedActivityTabs(), {
		wrapper: ({ children }) => (
			<QueryClientProvider client={client}>
				<Provider store={store}>{children}</Provider>
			</QueryClientProvider>
		)
	});
	const shownIds = () => view.result.current.screenshots.timeSlots.map(({ id }) => id);
	return { ...view, client, store, shownIds };
}

beforeEach(() => {
	serverSlots = { ana: [slot('ana-1', 'ana'), slot('ana-2', 'ana')], luis: [slot('luis-1', 'luis')], eva: [] };
	mockGetSlots.mockImplementation(async ({ employeeId }: { employeeId: string }) => [
		{ id: employeeId, timeSlots: serverSlots[employeeId] }
	]);
	mockDeleteSlots.mockImplementation(async ({ ids }: { ids: string[] }) => {
		serverSlots.ana = serverSlots.ana.filter(({ id }) => !ids.includes(id));
		return true;
	});
});

it('replaces the slots left by the previous member once the opened member has loaded', async () => {
	const { shownIds } = openTab({ member: 'luis', alreadyLoaded: serverSlots.ana });
	await waitFor(() => expect(shownIds()).toEqual(['luis-1']));
});

it.each([
	['their own slots', 'luis', ['luis-1']],
	['no slots for a member who tracked nothing', 'eva', []]
])('shows %s when the selected member changes', async (_title, member, expected) => {
	const { shownIds, store } = openTab({ member: 'ana' });
	await waitFor(() => expect(shownIds()).toEqual(['ana-1', 'ana-2']));
	act(() => store.set(activityTypeState, selected(member)));
	await waitFor(() => expect(shownIds()).toEqual(expected));
});

it.each([
	['one slot', ['ana-1'], ['ana-2']],
	['every slot', ['ana-1', 'ana-2'], []]
])('drops %s from the tab when it is deleted', async (_title, ids, expected) => {
	const { result, shownIds } = openTab({ member: 'ana' });
	await waitFor(() => expect(shownIds()).toEqual(['ana-1', 'ana-2']));
	await act(() => result.current.originalHooks.screenshots.deleteTimeSlots(ids));
	await waitFor(() => expect(shownIds()).toEqual(expected));
});

it('shows a slot recorded after the tab was opened', async () => {
	const { client, shownIds } = openTab({ member: 'luis' });
	await waitFor(() => expect(shownIds()).toEqual(['luis-1']));
	serverSlots.luis = [...serverSlots.luis, slot('luis-2', 'luis')];
	await act(() => client.invalidateQueries());
	await waitFor(() => expect(shownIds()).toEqual(['luis-1', 'luis-2']));
});

it('keeps the same list while nothing changed', async () => {
	const { result, rerender, shownIds } = openTab({ member: 'ana' });
	await waitFor(() => expect(shownIds()).toEqual(['ana-1', 'ana-2']));
	const before = result.current.screenshots.timeSlots;
	rerender();
	expect(result.current.screenshots.timeSlots).toBe(before);
	expect(mockGetSlots).toHaveBeenCalledTimes(1);
});
