/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'en' }));
jest.mock('@/core/components/common/popover', () => ({
	Popover: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
	PopoverTrigger: ({ children }: React.PropsWithChildren) => <>{children}</>,
	PopoverContent: ({ children, className }: React.PropsWithChildren<{ className?: string }>) => (
		<div data-testid="period-popover" className={className}>
			{children}
		</div>
	)
}));
jest.mock('@/core/components/common/calendar', () => ({ Calendar: () => null, compactCalendarClassNames: {} }));

import { PeriodPicker } from './period-picker';

const PERIOD = { from: new Date(2026, 11, 1), to: new Date(2026, 11, 7) };

/**
 * At the larger text sizes the picker's 21rem is wider than a 375px phone: the right of the presets and the calendar
 * left the screen.
 */
describe('the period picker, on a phone', () => {
	it('is never wider than the screen', () => {
		render(<PeriodPicker value={PERIOD} onChange={jest.fn()} />);

		expect(screen.getByTestId('period-popover').classList).toContain('max-w-[calc(100vw-1rem)]');
	});
});

/**
 * Presets plus calendar are taller than a 375 by 812 phone: the popup is capped to the room Base UI measures and
 * scrolls inside, so no preset or calendar row ends up above or below the screen.
 */
describe('the period picker, on a short screen', () => {
	it('is never taller than the room it has and scrolls inside', () => {
		render(<PeriodPicker value={PERIOD} onChange={jest.fn()} />);

		const { classList } = screen.getByTestId('period-popover');

		expect(classList).toContain('max-h-(--available-height)');
		expect(classList).toContain('overflow-y-auto');
	});
});
