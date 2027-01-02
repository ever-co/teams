/** @jest-environment jsdom */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { PropsWithChildren } from 'react';

import { activeTeamIdState, activeTeamTaskState, organizationTeamsState } from '@/core/stores';
import { currentOrganizationState } from '@/core/stores/user/user-organizations';

jest.mock('@/core/lib/helpers/cookies', () => ({
	getAccessTokenCookie: () => 'token',
	getOrganizationIdCookie: () => 'organization-a',
	getTenantIdCookie: () => 'tenant-a'
}));
jest.mock('../auth/use-reactive-access-token-cookie', () => ({ useReactiveAccessTokenCookie: () => 'token' }));
jest.mock('../organizations/projects/use-organization-projects-query', () => ({
	useOrganizationProjectsQuery: () => ({
		organizationProjects: [
			{ id: 'project-default', billable: true },
			{ id: 'project-internal', billable: false }
		]
	})
}));
jest.mock('@/core/services/client/api/organizations', () => ({ organizationProjectService: {} }));

import { useTimerBillable } from './use-timer-billable';

function renderTimerBillable(
	task: { id: string; projectId: string | null } | null,
	organization: { requireTask?: boolean } | null = null
) {
	const store = createStore();
	const team = { id: 'team-a', name: 'Team A', members: [], defaultProjectId: 'project-default', projects: [] };
	store.set(organizationTeamsState, [team] as never);
	store.set(activeTeamIdState, 'team-a');
	store.set(activeTeamTaskState, task as never);
	store.set(currentOrganizationState, organization as never);
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const wrapper = ({ children }: PropsWithChildren) => (
		<QueryClientProvider client={client}>
			<Provider store={store}>{children}</Provider>
		</QueryClientProvider>
	);
	return renderHook(() => useTimerBillable(), { wrapper }).result.current;
}

function renderBillableOf(task: { id: string; projectId: string | null }) {
	return renderTimerBillable(task).isBillable;
}

describe('useTimerBillable', () => {
	it("shows the billable value of the team's default project for a task saved without a project", () => {
		expect(renderBillableOf({ id: 'task-a', projectId: null })).toBe(true);
	});

	it("keeps the value of the task's own project", () => {
		expect(renderBillableOf({ id: 'task-a', projectId: 'project-internal' })).toBe(false);
	});
});

describe('useTimerBillable with no active task', () => {
	it("shows the billable value of the team's default project when a start without a task is allowed", () => {
		const timer = renderTimerBillable(null, { requireTask: false });

		expect(timer.isBillable).toBe(true);
	});

	it('keeps the switch locked, as there is no task to pick a value for', () => {
		const timer = renderTimerBillable(null, { requireTask: false });

		expect(timer.isLocked).toBe(true);
	});

	it('shows off when the organization requires a task, or is not read yet', () => {
		expect(renderTimerBillable(null, { requireTask: true }).isBillable).toBe(false);
		expect(renderTimerBillable(null, null).isBillable).toBe(false);
	});
});
