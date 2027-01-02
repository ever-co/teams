'use client';

import { useAtomValue } from 'jotai';

import { allowsStartWithoutTask } from '@/core/lib/helpers/timer-policy';
import { isActiveTaskPendingState } from '@/core/stores/timer/active-task-pending';
import { currentOrganizationState } from '@/core/stores/user/user-organizations';

/**
 * Whether a start may go without a task now: the current organization lets it, and no active task is still on its way.
 * It reads the organization the app already holds and never fetches it, so every timer instance can ask: `useTimerView`
 * is the one that reads it from the API.
 */
export function useAllowsStartWithoutTask(): boolean {
	const organization = useAtomValue(currentOrganizationState);
	const isActiveTaskPending = useAtomValue(isActiveTaskPendingState);
	return allowsStartWithoutTask(organization) && !isActiveTaskPending;
}
