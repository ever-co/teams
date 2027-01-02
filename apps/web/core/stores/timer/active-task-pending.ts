import { atom } from 'jotai';

import { activeTaskReadKeyOf, memberTaskIdOf } from '@/core/lib/utils/task.utils';
import { activeTeamDetailLoadingState, activeTeamState } from '../teams/organization-team';
import {
	activeTaskReadState,
	activeTeamTaskState,
	tasksByTeamState,
	teamTasksPagesLoadingState
} from '../teams/team-tasks';
import { userState } from '../user/user';

/**
 * Whether the member's active task may still arrive. After a reload it follows the team, the team's detail and the
 * task list, and a Start pressed before then would save the time without the task the member left active.
 *
 * A task the list does not hold is read by its id, which only the task card does: on a page without the card it stays
 * pending, rather than taken for no task.
 */
export const isActiveTaskPendingState = atom<boolean>((get) => {
	if (get(activeTeamTaskState)) {
		return false;
	}
	const activeTeam = get(activeTeamState);
	// The first team response lists the members without their active task: the detail brings it
	if (!activeTeam || get(activeTeamDetailLoadingState)) {
		return true;
	}
	const userId = get(userState)?.id;
	const member = activeTeam.members?.find((teamMember) => teamMember.employee?.userId === userId);
	const memberTaskId = memberTaskIdOf(member);
	if (!memberTaskId) {
		return false;
	}
	if (get(teamTasksPagesLoadingState)) {
		return true;
	}
	const isInTaskList = get(tasksByTeamState).some((task) => task.id === memberTaskId);
	if (isInTaskList) {
		return false;
	}
	return get(activeTaskReadState) !== activeTaskReadKeyOf(activeTeam.id, memberTaskId);
});
