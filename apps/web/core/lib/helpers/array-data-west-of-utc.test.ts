/**
 * @jest-environment <rootDir>/test/environments/jsdom-west-of-utc.ts
 *
 * groupByTime — the Timesheet section of a task lists its activities under the day they were recorded.
 *
 * Regression: the day came from `new Date('2026-12-23')`, which is UTC midnight, so west of UTC every activity was
 * listed one day early. A UTC host (CI) hides it: the environment runs this file in New York (UTC-5 in December).
 */
import { activitySchema, type TActivity } from '@/core/types/schemas';
import { groupByTime } from './array-data';

// Gauzy writes `date` and `time` in UTC; `recordedAt` is the same moment
const activity = (id: string, date: string, time: string, recordedAt?: Date | null): TActivity =>
	({ id, title: 'App', description: null, date, time, recordedAt }) as TActivity;

const recorded = (id: string, date: string, time: string) => activity(id, date, time, new Date(`${date}T${time}Z`));

const daysOf = (data: TActivity[]) =>
	groupByTime(data).map((group) => ({ date: group.date, ids: group.items.map((item) => item.id) }));

describe('groupByTime west of UTC', () => {
	it('lists an activity of midday under its own day', () => {
		expect(daysOf([recorded('midday', '2026-12-23', '17:00:00')])).toEqual([
			{ date: 'Wed Dec 23 2026', ids: ['midday'] }
		]);
	});

	it('keeps the evening with the rest of the local day once UTC is already on the next one', () => {
		const midday = recorded('midday', '2026-12-23', '17:00:00');
		const evening = recorded('evening', '2026-12-24', '01:00:00');

		expect(daysOf([midday, evening])).toEqual([{ date: 'Wed Dec 23 2026', ids: ['midday', 'evening'] }]);
	});

	it('reads the date and time columns as UTC when a row has no recordedAt', () => {
		const midday = activity('midday', '2026-12-23', '17:00:00');
		const evening = activity('evening', '2026-12-24', '01:00:00');

		expect(daysOf([midday, evening])).toEqual([{ date: 'Wed Dec 23 2026', ids: ['midday', 'evening'] }]);
	});

	it('reads the date and time columns as UTC when Gauzy answers a null recordedAt', () => {
		const recordedAt = activitySchema.shape.recordedAt.parse(null);

		expect(daysOf([activity('older', '2026-12-23', '17:00:00', recordedAt)])).toEqual([
			{ date: 'Wed Dec 23 2026', ids: ['older'] }
		]);
	});

	it('puts the latest day first', () => {
		const first = recorded('first', '2026-12-22', '17:00:00');
		const last = recorded('last', '2026-12-24', '17:00:00');

		expect(daysOf([first, last])).toEqual([
			{ date: 'Thu Dec 24 2026', ids: ['last'] },
			{ date: 'Tue Dec 22 2026', ids: ['first'] }
		]);
	});
});
