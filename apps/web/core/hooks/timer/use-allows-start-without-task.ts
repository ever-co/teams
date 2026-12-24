'use client';

import { useAtomValue } from 'jotai';

import { allowsStartWithoutTask } from '@/core/lib/helpers/timer-policy';
import { currentOrganizationState } from '@/core/stores/user/user-organizations';

/**
 * Whether the current organization lets a start go without a task. It reads the organization the app already holds and
 * never fetches it, so every timer instance can ask: `useTimerView` is the one that reads it from the API.
 */
export function useAllowsStartWithoutTask(): boolean {
	const organization = useAtomValue(currentOrganizationState);
	return allowsStartWithoutTask(organization);
}
