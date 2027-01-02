/** @jest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { PropsWithChildren } from 'react';

import { activityTypeState } from '@/core/stores/timer/activity-type';
import type { TActivityFilter } from '@/core/types/schemas';

const TASK_ID = 'task-1';

type TMockUser = {
	id: string;
	tenantId?: string;
	roleId?: string | null;
	role?: { name: string } | null;
	employee?: { id: string; organizationId: string } | null;
};

const mockAuth: { user: TMockUser | undefined } = { user: undefined };
const mockPermissions: { myPermissions: string[]; isLoaded: boolean } = {
	myPermissions: [],
	isLoaded: true
};
let mockOrganizationCookie: string | undefined;
const mockGetActivities = jest.fn();

jest.mock('../auth', () => ({ useAuthenticateUser: () => mockAuth }));
jest.mock('../users', () => ({ useUserProfilePage: () => ({ loadTaskStatsIObserverRef: null }) }));
jest.mock('@/core/hooks/roles/use-my-role-permissions-query', () => ({
	useMyRolePermissionsQuery: () => mockPermissions
}));
jest.mock('@/core/lib/helpers/cookies', () => ({
	getOrganizationIdCookie: () => mockOrganizationCookie
}));
jest.mock('@/core/services/client/api/activities', () => ({
	activityService: { getActivities: (params: unknown) => mockGetActivities(params) }
}));

import { useTaskTimeSheets } from './use-task-activity';

const entry = { id: 'activity-1', employeeId: 'employee-1', duration: 5400 };
const managerEntries = [entry, { id: 'activity-2', employeeId: 'employee-2', duration: 1800 }];

function userWithRole(roleName: string | null): TMockUser {
	return {
		id: 'user-1',
		tenantId: 'tenant-1',
		role: roleName ? { name: roleName } : null,
		employee: { id: 'employee-1', organizationId: 'organization-1' }
	};
}

function renderTaskTimeSheets(
	taskId = TASK_ID,
	member: TActivityFilter['member'] = null,
	client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
	const store = createStore();
	store.set(activityTypeState, { type: 'DATE', member });
	const wrapper = ({ children }: PropsWithChildren) => (
		<QueryClientProvider client={client}>
			<Provider store={store}>{children}</Provider>
		</QueryClientProvider>
	);
	return renderHook(() => useTaskTimeSheets(taskId), { wrapper });
}

describe('useTaskTimeSheets', () => {
	beforeEach(() => {
		mockGetActivities.mockReset();
		mockGetActivities.mockResolvedValue([entry]);
		mockOrganizationCookie = undefined;
		mockPermissions.myPermissions = [];
		mockPermissions.isLoaded = true;
	});

	it.each(['EMPLOYEE', 'ADMIN', 'SUPER_ADMIN', 'MANAGER', null])(
		'reads the entries of a task opened directly by a user whose role is %s',
		async (roleName) => {
			mockAuth.user = userWithRole(roleName);
			const { result } = renderTaskTimeSheets();

			await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
			expect(mockGetActivities).toHaveBeenCalledTimes(1);
			expect(mockGetActivities).toHaveBeenCalledWith({ taskId: TASK_ID });
		}
	);

	it("reads them after another member's card or profile was opened", async () => {
		mockAuth.user = userWithRole('EMPLOYEE');
		const colleague = { employeeId: 'employee-2' } as TActivityFilter['member'];
		const { result } = renderTaskTimeSheets(TASK_ID, colleague);

		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
	});

	it('falls back to the active organization cookie when an admin has no employee relation', async () => {
		mockAuth.user = { ...userWithRole('ADMIN'), employee: null };
		mockOrganizationCookie = 'organization-cookie-1';
		const { result } = renderTaskTimeSheets();

		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
		expect(mockGetActivities).toHaveBeenCalledTimes(1);
		expect(mockGetActivities).toHaveBeenCalledWith({ taskId: TASK_ID });
	});

	it('does not reuse cached manager entries after switching to an employee in the same session', async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		mockAuth.user = {
			...userWithRole('MANAGER'),
			id: 'manager-user',
			roleId: 'role-manager',
			employee: { id: 'employee-manager', organizationId: 'organization-1' }
		};
		mockPermissions.myPermissions = ['CHANGE_SELECTED_EMPLOYEE'];
		mockGetActivities.mockResolvedValueOnce(managerEntries).mockResolvedValueOnce([entry]);

		const { result, rerender } = renderTaskTimeSheets(TASK_ID, null, client);
		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual(managerEntries));

		mockAuth.user = {
			...userWithRole('EMPLOYEE'),
			id: 'employee-user',
			roleId: 'role-employee',
			employee: { id: 'employee-1', organizationId: 'organization-1' }
		};
		mockPermissions.myPermissions = [];
		rerender();

		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
		expect(mockGetActivities).toHaveBeenCalledTimes(2);
	});

	it('refetches when CHANGE_SELECTED_EMPLOYEE permission is revoked for the same user', async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		mockAuth.user = { ...userWithRole('MANAGER'), roleId: 'role-1' };
		mockPermissions.myPermissions = ['CHANGE_SELECTED_EMPLOYEE'];
		mockGetActivities.mockResolvedValueOnce(managerEntries).mockResolvedValueOnce([entry]);

		const { result, rerender } = renderTaskTimeSheets(TASK_ID, null, client);
		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual(managerEntries));

		mockPermissions.myPermissions = [];
		rerender();

		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
		expect(mockGetActivities).toHaveBeenCalledTimes(2);
	});

	it('does not reuse a pre-permissions response once permissions resolve without CHANGE_SELECTED_EMPLOYEE', async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		mockAuth.user = { ...userWithRole('MANAGER'), roleId: 'role-1' };
		mockPermissions.isLoaded = false;
		mockPermissions.myPermissions = [];
		mockGetActivities.mockResolvedValueOnce(managerEntries).mockResolvedValueOnce([entry]);

		const { result, rerender } = renderTaskTimeSheets(TASK_ID, null, client);
		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual(managerEntries));

		mockPermissions.isLoaded = true;
		mockPermissions.myPermissions = [];
		rerender();

		await waitFor(() => expect(result.current.getTaskTimesheets()).toEqual([entry]));
		expect(mockGetActivities).toHaveBeenCalledTimes(2);
	});

	it.each([
		['the user has not loaded', undefined, TASK_ID],
		['the user has no tenant', { ...userWithRole('MANAGER'), tenantId: undefined }, TASK_ID],
		[
			'the user has no employee and no organization cookie',
			{ ...userWithRole('MANAGER'), employee: null },
			TASK_ID
		],
		['there is no task id', userWithRole('MANAGER'), '']
	])('asks for nothing while %s', (_case, user, taskId) => {
		mockAuth.user = user;
		const { result } = renderTaskTimeSheets(taskId);

		expect(mockGetActivities).not.toHaveBeenCalled();
		expect(result.current.loading).toBe(false);
		expect(result.current.getTaskTimesheets()).toEqual([]);
	});
});
