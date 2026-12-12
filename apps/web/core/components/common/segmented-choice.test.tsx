/** @jest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedChoice } from './segmented-choice';

const OPTIONS = [
	{ value: 'low', label: <span aria-hidden="true">a</span>, ariaLabel: 'Low' },
	{ value: 'high', label: <span aria-hidden="true">A</span>, ariaLabel: 'High' }
] as const;

describe('SegmentedChoice (#3758)', () => {
	it('names a radio by its aria label when the visible label is a glyph', () => {
		render(<SegmentedChoice name="size" legend="Size" options={OPTIONS} value="low" onChange={jest.fn()} />);

		const low = screen.getByRole<HTMLInputElement>('radio', { name: 'Low' });
		const high = screen.getByRole<HTMLInputElement>('radio', { name: 'High' });
		expect(low.checked).toBe(true);
		expect(high.checked).toBe(false);
	});

	it('reports the option that was picked', () => {
		const onChange = jest.fn();
		render(<SegmentedChoice name="size" legend="Size" options={OPTIONS} value="low" onChange={onChange} />);

		fireEvent.click(screen.getByRole('radio', { name: 'High' }));

		expect(onChange).toHaveBeenCalledWith('high');
	});

	it('shows the legend unless it is hidden, and keeps it for screen readers when hidden', () => {
		const { rerender } = render(
			<SegmentedChoice name="size" legend="Size" options={OPTIONS} value="low" onChange={jest.fn()} />
		);
		expect(screen.getByText('Size').classList.contains('sr-only')).toBe(false);

		rerender(
			<SegmentedChoice
				name="size"
				legend="Size"
				options={OPTIONS}
				value="low"
				onChange={jest.fn()}
				isLegendHidden
			/>
		);

		expect(screen.getByText('Size').classList.contains('sr-only')).toBe(true);
		expect(screen.getByRole('group', { name: 'Size' })).toBeTruthy();
	});
});
