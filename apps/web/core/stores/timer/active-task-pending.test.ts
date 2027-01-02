/**
 * After a reload the member's active task arrives late: the team first, then its detail with the task's id, then the
 * task itself, from the team's list or read by its id. Start waits for it, so it never saves time without that task.
 */
import { createStore } from 'jotai';

import { activeTeamDetailLoadingState, organizationTeamsState } from '../teams/organization-team';
import { activeTaskReadKeyOf } from '@/core/lib/utils/task.utils';
import {
	activeTaskReadState,
	activeTeamTaskState,
	teamTasksPagesLoadingState,
	teamTasksState
} from '../teams/team-tasks';
import { userState } from '../user/user';
import { isActiveTaskPendingState } from './active-task-pending';

const USER_ID = 'user-1';

function teamWith(member: { activeTaskId?: string; lastWorkedTask?: { id: string } }) {
	return { id: 'team-1', name: 'Team', members: [{ id: 'member-1', employee: { userId: USER_ID }, ...member }] };
}

function storeWith(team: object | null) {
	const store = createStore();
	store.set(userState, { id: USER_ID } as never);
	store.set(organizationTeamsState, (team ? [team] : []) as never);
	return store;
}

describe('isActiveTaskPendingState', () => {
	it('waits for the team, then for its detail', () => {
		expect(storeWith(null).get(isActiveTaskPendingState)).toBe(true);

		const store = storeWith(teamWith({}));
		store.set(activeTeamDetailLoadingState, true);
		expect(store.get(isActiveTaskPendingState)).toBe(true);
	});

	it.each([
		['the active task', { activeTaskId: 'task-1' }],
		['the last worked task', { lastWorkedTask: { id: 'task-1' } }]
	])('waits for %s the team names, from the list and then by its id', (_case, member) => {
		const store = storeWith(teamWith(member));

		store.set(teamTasksPagesLoadingState, true);
		expect(store.get(isActiveTaskPendingState)).toBe(true);

		store.set(teamTasksPagesLoadingState, false);
		expect(store.get(isActiveTaskPendingState)).toBe(true);
	});

	it('is over once the list holds the task, which the member may have left since', () => {
		const store = storeWith(teamWith({ lastWorkedTask: { id: 'task-1' } }));
		store.set(teamTasksState, [{ id: 'task-1', title: 'Task' }] as never);

		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});

	it('waits again for the same task in another team, which may accept it', () => {
		const store = storeWith(teamWith({ activeTaskId: 'task-1' }));
		store.set(activeTaskReadState, activeTaskReadKeyOf('team-2', 'task-1'));

		expect(store.get(isActiveTaskPendingState)).toBe(true);
	});

	it('is over once the task is there', () => {
		const store = storeWith(teamWith({ activeTaskId: 'task-1' }));
		store.set(teamTasksPagesLoadingState, true);
		store.set(activeTeamTaskState, { id: 'task-1' } as never);

		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});

	it('is over when the task the team names is found nowhere', () => {
		const store = storeWith(teamWith({ activeTaskId: 'deleted-task' }));
		store.set(activeTaskReadState, activeTaskReadKeyOf('team-1', 'deleted-task'));

		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});

	it('does not wait for the task list when the member has no task', () => {
		const store = storeWith(teamWith({}));
		store.set(teamTasksPagesLoadingState, true);

		expect(store.get(isActiveTaskPendingState)).toBe(false);
	});
});
