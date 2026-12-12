/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import type { TimesheetFormatters } from '@/core/lib/utils/dashboards/timesheets';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/core/components/common/popover', () => ({
	Popover: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
	PopoverTrigger: ({ render: trigger }: { render: React.ReactElement }) => trigger,
	PopoverContent: ({ children, className }: React.PropsWithChildren<{ className?: string }>) => (
		<div data-testid="grid-settings-popover" className={className}>
			{children}
		</div>
	)
}));
jest.mock('@/core/components/common/display-menu-parts', () => ({
	DisplayRow: ({ children }: React.PropsWithChildren) => <div>{children}</div>
}));
jest.mock('@/core/components/common/segmented-control', () => ({ SegmentedControl: () => null }));
jest.mock('@/core/components/common/select', () => ({
	Select: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
	SelectTrigger: () => null,
	SelectContent: () => null,
	SelectItem: () => null,
	SelectValue: () => null
}));

import { CalendarGridSettingsMenu } from './calendar-grid-settings-menu';

const formatters: TimesheetFormatters = {
	time: () => '12:00 AM',
	dayDate: () => 'Nov 9',
	weekday: () => 'Monday',
	weekdayShort: () => 'Mon',
	monthTitle: () => 'November',
	dayNumber: () => '9'
};

/**
 * At the larger text sizes the 20rem popover is wider than a 375px phone: the select arrows, the hint and the last row
 * option left the screen.
 */
describe('the Calendar grid settings, on a phone', () => {
	it('is never wider than the screen', () => {
		render(<CalendarGridSettingsMenu formatters={formatters} />);

		expect(screen.getByTestId('grid-settings-popover').classList).toContain('max-w-[calc(100vw-1rem)]');
	});
});
