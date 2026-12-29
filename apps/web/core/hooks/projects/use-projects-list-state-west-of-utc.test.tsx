/** @jest-environment <rootDir>/test/environments/jsdom-west-of-utc.ts */

import { act, render, renderHook } from '@testing-library/react';
import { ProjectDatesCell } from '@/core/components/projects/project-cells';
import { projectMatchesDateRange, readProjectDateRange, realDateOf } from '@/core/lib/utils/project-list';
import type { TOrganizationProject } from '@/core/types/schemas';
import { useProjectsListState } from './use-projects-list-state';

const mockReplace = jest.fn();
const mockSearchParams = new URLSearchParams('');

jest.mock('next-intl', () => ({
	useTranslations: () => (key: string) => key,
	useLocale: () => 'en'
}));
jest.mock('next/navigation', () => ({
	useSearchParams: () => mockSearchParams,
	useRouter: () => ({ replace: mockReplace }),
	usePathname: () => '/projects'
}));

function paramsAfterPicking(from: Date, to: Date) {
	const { result } = renderHook(() => useProjectsListState({ showsConsumption: true }));
	act(() => result.current.setDateRange({ from, to }));
	const url = String(mockReplace.mock.calls[0][0]);
	return new URLSearchParams(url.split('?')[1]);
}

function projectOf(overrides: Partial<TOrganizationProject>): TOrganizationProject {
	return { id: 'project', name: 'project', public: null, owner: null, code: null, ...overrides };
}

const FIRST_TO_TENTH = new URLSearchParams('dateFrom=2026-12-01&dateTo=2026-12-10');

describe('the date range of the Projects page, west of UTC', () => {
	it('keeps the picked days in the URL', () => {
		const params = paramsAfterPicking(new Date(2026, 11, 1), new Date(2026, 11, 10));

		expect(params.get('dateFrom')).toBe('2026-12-01');
		expect(params.get('dateTo')).toBe('2026-12-10');
	});

	it('keeps the day of a preset that gives an evening or the last moment of a month', () => {
		const params = paramsAfterPicking(new Date(2026, 11, 10, 21, 30), new Date(2026, 11, 31, 23, 59, 59, 999));

		expect(params.get('dateFrom')).toBe('2026-12-10');
		expect(params.get('dateTo')).toBe('2026-12-31');
	});

	it('reads the picked days back from the URL', () => {
		const range = readProjectDateRange(FIRST_TO_TENTH);

		expect(range?.from?.toDateString()).toBe('Tue Dec 01 2026');
		expect(range?.to?.toDateString()).toBe('Thu Dec 10 2026');
	});

	it('has no range when a bound is missing or cannot be read', () => {
		expect(readProjectDateRange(new URLSearchParams('dateFrom=2026-12-01'))).toBeUndefined();
		expect(readProjectDateRange(new URLSearchParams('dateFrom=&dateTo=2026-12-10'))).toBeUndefined();
		expect(readProjectDateRange(new URLSearchParams('dateFrom=nope&dateTo=2026-12-10'))).toBeUndefined();
		expect(readProjectDateRange(new URLSearchParams('dateFrom=2026-13-01&dateTo=2027-01-10'))).toBeUndefined();
		expect(readProjectDateRange(new URLSearchParams('dateFrom=2026-02-30&dateTo=2026-03-10'))).toBeUndefined();
	});

	it.each([
		['the evening before the first day', false, new Date(2026, 10, 30, 22)],
		['the first day', true, new Date(2026, 11, 1)],
		['midday of the last day', true, new Date(2026, 11, 10, 12)],
		['the day after the last', false, new Date(2026, 11, 11)]
	])('matches a project created on %s: %s', (_label, expected, createdAt) => {
		expect(projectMatchesDateRange(projectOf({ createdAt }), readProjectDateRange(FIRST_TO_TENTH))).toBe(expected);
	});

	it.each([
		['2026-11-30T00:00:00.000Z', false],
		['2026-12-01T00:00:00.000Z', true],
		['2026-12-10T00:00:00.000Z', true],
		['2026-12-11T00:00:00.000Z', false]
	])('counts a date stored as midnight UTC as the day it names, %s: %s', (stored, expected) => {
		const range = readProjectDateRange(FIRST_TO_TENTH);
		const day = new Date(stored);

		expect(projectMatchesDateRange(projectOf({ startDate: day }), range)).toBe(expected);
		expect(projectMatchesDateRange(projectOf({ endDate: day }), range)).toBe(expected);
		expect(projectMatchesDateRange(projectOf({ startDate: day, endDate: day }), range)).toBe(expected);
	});

	it('shows in the list the day the filter counts, for a date stored as midnight UTC', () => {
		const { container } = render(
			<ProjectDatesCell startDate={new Date('2025-12-01T00:00:00.000Z')} endDate={new Date(2025, 11, 10)} />
		);

		expect(container.textContent).toContain('Dec 1');
		expect(container.textContent).toContain('Dec 10');
	});

	it('reads the epoch as no date, and the first day of 1971 as a date', () => {
		expect(realDateOf('1970-01-01T00:00:00.000Z')).toBeNull();
		expect(realDateOf('1971-01-01T00:00:00.000Z')).not.toBeNull();
	});

	it('falls back to the creation day when both dates are the epoch', () => {
		const epoch = new Date(0);
		const project = projectOf({ startDate: epoch, endDate: epoch, createdAt: new Date(2026, 11, 5, 12) });

		expect(projectMatchesDateRange(project, readProjectDateRange(FIRST_TO_TENTH))).toBe(true);
	});

	it('matches a project whose dates are the local midnight the project form saves', () => {
		const range = readProjectDateRange(FIRST_TO_TENTH);

		expect(projectMatchesDateRange(projectOf({ startDate: new Date(2026, 11, 10) }), range)).toBe(true);
		expect(projectMatchesDateRange(projectOf({ endDate: new Date(2026, 10, 30) }), range)).toBe(false);
	});
});
