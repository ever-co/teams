import { atom } from 'jotai';

export const timezoneListState = atom<string[]>([]);

export const activeTimezoneIdState = atom<string | null>(null);

export const timezonesFetchingState = atom<boolean>(false);

/** The active zone if it is in the list, else the first zone listed, else none. */
export const activeTimezoneState = atom<string | null>((get) => {
	const zones = get(timezoneListState);
	const wanted = get(activeTimezoneIdState);
	return (wanted && zones.includes(wanted) ? wanted : zones[0]) || null;
});
