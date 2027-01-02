/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { ReactNode } from 'react';

import { organizationTeamsState } from '@/core/stores';
import { activeTeamDetailLoadingState } from '@/core/stores/teams/organization-team';
import { currentOrganizationState } from '@/core/stores/user/user-organizations';
import { useAllowsStartWithoutTask } from './use-allows-start-without-task';

function allowsWith(organization: { requireTask?: boolean | null } | null, isTeamDetailLoading = false) {
	const store = createStore();
	store.set(organizationTeamsState, [{ id: 'team-1', name: 'Team', members: [] }] as never);
	store.set(activeTeamDetailLoadingState, isTeamDetailLoading);
	store.set(currentOrganizationState, organization as never);
	const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
	return renderHook(() => useAllowsStartWithoutTask(), { wrapper }).result.current;
}

describe('useAllowsStartWithoutTask', () => {
	it('allows it for an organization read with the require-task switch off', () => {
		expect(allowsWith({ requireTask: false })).toBe(true);
	});

	it('refuses it while the active task may still arrive', () => {
		expect(allowsWith({ requireTask: false }, true)).toBe(false);
	});

	it.each([
		['requires a task', { requireTask: true }],
		['has no such switch', {}],
		['is not read yet', null]
	])('refuses it for an organization that %s', (_case, organization) => {
		expect(allowsWith(organization)).toBe(false);
	});
});
