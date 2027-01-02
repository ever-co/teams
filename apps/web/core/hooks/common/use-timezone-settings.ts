'use client';

import { useCallback } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { setActiveTimezoneCookie } from '@/core/lib/helpers/index';
import { activeTimezoneIdState, activeTimezoneState, timezoneListState, timezonesFetchingState } from '@/core/stores';

/**
 * Time zone preference of the signed-in user: the known zones, the active one, and a setter that writes both the
 * store and the cookie (so the server renders the same zone on the next request).
 */
export function useTimezoneSettings() {
	const timezones = useAtomValue(timezoneListState);
	const timezonesFetching = useAtomValue(timezonesFetchingState);
	const activeTimezone = useAtomValue(activeTimezoneState);
	const storeActiveTimezone = useSetAtom(activeTimezoneIdState);

	const setActiveTimezone = useCallback(
		(zone: string) => {
			storeActiveTimezone(zone);
			setActiveTimezoneCookie(zone);
		},
		[storeActiveTimezone]
	);

	return { timezones, timezonesFetching, activeTimezone, setActiveTimezone };
}
