/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

jest.mock('@/core/components/layouts/page-skeleton', () => ({ PageUpdatingBar: () => null }));

import { DashboardToolbar } from './dashboard-layout';

/**
 * A 375px phone at the largest text size is a band 16.75rem wide: the controls were squeezed to 56px around a 145px
 * period stepper, and the stepper ran over the view choices beside it.
 */
describe('the toolbar band of a report, in a narrow band', () => {
	it('measures its own width, which the open sidebar and the text size both change', () => {
		const { container } = render(<DashboardToolbar title="Calendar" controls={<span />} />);

		expect((container.firstElementChild as HTMLElement).classList).toContain('@container/band');
	});

	it('lets the controls take the whole row under the phone layout they were drawn for, so the view choices wrap', () => {
		render(
			<DashboardToolbar
				title="Calendar"
				controls={<span data-testid="controls" />}
				trailingControls={<span data-testid="trailing" />}
			/>
		);

		const controlsRow = screen.getByTestId('controls').parentElement as HTMLElement;
		const trailingRow = screen.getByTestId('trailing').parentElement as HTMLElement;

		expect(controlsRow.classList).toContain('@max-[21.4rem]/band:basis-full');
		expect(controlsRow.classList).toContain('flex-1');
		expect(trailingRow.classList).not.toContain('@max-[21.4rem]/band:basis-full');
	});
});
