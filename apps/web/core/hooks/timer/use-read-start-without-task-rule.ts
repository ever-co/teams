'use client';

import { useAtomValue } from 'jotai';

import { useGetCurrentOrganization } from '@/core/hooks/auth/use-current-organization';
import { activeTeamTaskState, timerStatusState } from '@/core/stores';

/**
 * Reads the organization where Start needs its Require task switch: a timer read as stopped, with no active task.
 * A page load that restores an active task still reads it once, as the timer status arrives before that task.
 */
export function useReadStartWithoutTaskRule(): void {
	const activeTeamTask = useAtomValue(activeTeamTaskState);
	const timerStatus = useAtomValue(timerStatusState);
	const isStatusRead = timerStatus !== null;
	const isStopped = !timerStatus?.running;
	const hasNoTaskToStart = !activeTeamTask;
	const asksIfATaskIsRequired = isStatusRead && isStopped && hasNoTaskToStart;
	useGetCurrentOrganization({ enabled: asksIfATaskIsRequired });
}
