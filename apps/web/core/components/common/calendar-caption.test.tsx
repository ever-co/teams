/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

import { Calendar } from './calendar';

/**
 * In a popover clamped to a 375px phone at the larger text sizes, the month, the year and the "Today" stepper no
 * longer fit one row: the year ran under the stepper.
 */
describe('the calendar caption, in a narrow calendar', () => {
	it('drops the Today stepper under the month and the year instead of running over them', () => {
		render(<Calendar mode="single" />);

		const stepper = screen.getByRole('button', { name: /today/i }).parentElement as HTMLElement;
		const caption = stepper.parentElement as HTMLElement;

		expect(caption.classList).toContain('flex-wrap');
		expect(stepper.classList).toContain('ml-auto');
	});
});
