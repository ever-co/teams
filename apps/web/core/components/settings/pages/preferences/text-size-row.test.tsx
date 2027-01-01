/** @jest-environment jsdom */

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { TextSize } from '@/core/lib/utils/text-size';

type Children = Readonly<{ children?: ReactNode }>;

const mockChangeTextSize = jest.fn<boolean, [TextSize]>();
const mockRetry = jest.fn();
const mockToastError = jest.fn();

let mockPreference = {
	textSize: 'default' as TextSize,
	isReady: true,
	hasFailed: false
};

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { error: (message: string) => mockToastError(message) } }));
jest.mock('@/core/components/duplicated-components/_button', () => ({
	Button: ({ children, onClick }: Children & { onClick?: () => void }) => (
		<button type="button" onClick={onClick}>
			{children}
		</button>
	)
}));
jest.mock('@/core/hooks/settings/use-text-size-preference', () => ({
	useTextSizePreference: () => ({ ...mockPreference, retry: mockRetry, changeTextSize: mockChangeTextSize })
}));

import { TextSizeRow } from './text-size-row';

beforeEach(() => {
	mockPreference = { textSize: 'default', isReady: true, hasFailed: false };
	mockChangeTextSize.mockReturnValue(true);
});

describe('TextSizeRow (#3758)', () => {
	it('offers the five steps and checks the one in use', () => {
		mockPreference.textSize = 'large';

		render(<TextSizeRow />);

		const radios = screen.getAllByRole<HTMLInputElement>('radio');
		const names = radios.map((radio) => radio.getAttribute('aria-label'));
		expect(names).toEqual([
			'settings.preferences.TEXT_SIZE_SMALLER',
			'settings.preferences.TEXT_SIZE_SMALL',
			'settings.preferences.TEXT_SIZE_DEFAULT',
			'settings.preferences.TEXT_SIZE_LARGE',
			'settings.preferences.TEXT_SIZE_LARGER'
		]);
		const checked = radios.filter((radio) => radio.checked);
		expect(checked).toHaveLength(1);
		expect(checked[0]?.value).toBe('large');
	});

	it('names the step in use beside the control', () => {
		mockPreference.textSize = 'larger';

		render(<TextSizeRow />);

		const named = screen.getAllByText('settings.preferences.TEXT_SIZE_LARGER');
		expect(named.length).toBeGreaterThan(0);
	});

	it('changes the size on a pick and stays quiet when the browser kept it', () => {
		render(<TextSizeRow />);

		fireEvent.click(screen.getByRole('radio', { name: 'settings.preferences.TEXT_SIZE_LARGER' }));

		expect(mockChangeTextSize).toHaveBeenCalledWith('larger');
		expect(mockToastError).not.toHaveBeenCalled();
	});

	it('says so when the browser refused to keep the choice', () => {
		mockChangeTextSize.mockReturnValue(false);
		render(<TextSizeRow />);

		fireEvent.click(screen.getByRole('radio', { name: 'settings.preferences.TEXT_SIZE_SMALLER' }));

		expect(mockToastError).toHaveBeenCalledWith('settings.preferences.TEXT_SIZE_SAVE_FAILED');
	});

	it('shows a placeholder instead of the control while the account loads', () => {
		mockPreference.isReady = false;

		render(<TextSizeRow />);

		expect(screen.queryAllByRole('radio')).toHaveLength(0);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('says the account could not load and offers a retry', () => {
		mockPreference.isReady = false;
		mockPreference.hasFailed = true;

		render(<TextSizeRow />);

		expect(screen.getByRole('alert').textContent).toContain('settings.preferences.TEXT_SIZE_LOAD_FAILED');
		fireEvent.click(screen.getByRole('button', { name: 'notifications.RETRY' }));
		expect(mockRetry).toHaveBeenCalledTimes(1);
	});
});
