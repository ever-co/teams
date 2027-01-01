/** @jest-environment jsdom */
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { activityTypeState } from '@/core/stores/timer/activity-type';
import { useTimeDailyActivity } from './use-time-daily-activity';
import { useOptimizedActivityTabs } from './use-optimized-activity-tabs';

let mockRole: string;
let mockPermissions: string[];
let mockMember: { employeeId: string } | null;
const mockDaily = jest.fn();

jest.mock('../auth', () => ({
	useAuthenticateUser: () => ({
		user: { tenantId: 'tenant', employee: { id: 'self', organizationId: 'org' }, role: { name: mockRole } }
	})
}));
jest.mock('@/core/hooks/roles/use-my-role-permissions-query', () => ({
	useMyRolePermissionsQuery: () => ({ myPermissions: mockPermissions })
}));
jest.mock('@/core/services/client/api/activities', () => ({
	activityService: { getDailyActivities: (params: unknown) => mockDaily(params) }
}));
jest.mock('./use-time-slots', () => ({ useTimeSlots: () => ({ timeSlots: [] }) }));
jest.mock('@/core/hooks/users', () => ({ useUserSelectedPage: () => ({}) }));
jest.mock('@/core/hooks/tasks/use-task-filter', () => ({ useTaskFilter: () => ({ tasksFiltered: [] }) }));

function filter(member: typeof mockMember) {
	return { type: 'DATE', member } as ReturnType<typeof activityTypeState.read>;
}

function setup<T>(hook: () => T) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const store = createStore();
	store.set(activityTypeState, filter(mockMember));
	const view = renderHook(hook, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={client}>
				<Provider store={store}>{children}</Provider>
			</QueryClientProvider>
		)
	});
	return { ...view, store };
}

beforeEach(() => {
	mockRole = 'ADMIN';
	mockPermissions = ['CHANGE_SELECTED_EMPLOYEE'];
	mockMember = { employeeId: 'other' };
	mockDaily.mockResolvedValue([{ employeeId: 'self' }, { employeeId: 'other' }]);
});

it.each([
	['ADMIN', 'APP', 'visitedApps'],
	['SUPER_ADMIN', 'SITE', 'visitedSites']
] as const)('%s sees only the selected employee’s %s rows', async (role, type, field) => {
	mockRole = role;
	const { result } = setup(() => useTimeDailyActivity(type));
	expect(mockDaily).toHaveBeenCalledWith(expect.objectContaining({ employeeId: 'other', type }));
	await waitFor(() => expect(result.current[field]).toEqual([{ employeeId: 'other' }]));
});

it('does not request another employee by manager role alone', () => {
	mockRole = 'MANAGER';
	mockPermissions = [];
	setup(() => useTimeDailyActivity('APP'));
	expect(mockDaily).not.toHaveBeenCalled();
});

it('defaults to the viewer without requiring a permission', async () => {
	mockRole = 'EMPLOYEE';
	mockPermissions = [];
	mockMember = null;
	const { result } = setup(() => useTimeDailyActivity('SITE'));
	await waitFor(() => expect(result.current.visitedSites).toEqual([{ employeeId: 'self' }]));
});

it('does not query an empty employee id', () => {
	mockMember = { employeeId: '' };
	setup(() => useTimeDailyActivity('APP'));
	expect(mockDaily).not.toHaveBeenCalled();
});

it('drops both cached team tabs when permission is lost', async () => {
	mockRole = 'MANAGER';
	mockDaily.mockResolvedValue([{ employeeId: 'other' }]);
	const { result, rerender } = setup(() => useOptimizedActivityTabs());
	await waitFor(() => {
		expect(result.current.apps.visitedApps).toHaveLength(1);
		expect(result.current.visitedSites.visitedSites).toHaveLength(1);
	});
	mockPermissions = [];
	rerender();
	expect(result.current.apps.visitedApps).toEqual([]);
	expect(result.current.visitedSites.visitedSites).toEqual([]);
});

it('clears the previous employee while the next request is pending', async () => {
	mockRole = 'MANAGER';
	mockDaily.mockResolvedValueOnce([{ employeeId: 'other' }]).mockReturnValueOnce(new Promise(() => {}));
	const { result, store } = setup(() => useTimeDailyActivity('APP'));
	await waitFor(() => expect(result.current.visitedApps).toHaveLength(1));
	act(() => {
		store.set(activityTypeState, filter({ employeeId: 'next' }));
	});
	expect(result.current.visitedApps).toEqual([]);
});
