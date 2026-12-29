/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { ConnectedAssistant } from './connected-assistant';

const mockAsk = jest.fn();
const mockStop = jest.fn();
let mockAvailable = true;
let mockPending = false;
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/core/components/duplicated-components/_button', () => ({ Button: 'button' }));
jest.mock('@/core/components/icons', () => ({ ArrowUp: 'span', Stop: 'span' }));
jest.mock('../hooks/use-connected-assistant', () => ({
	useConsultationScope: () => (mockAvailable ? { key: 'current' } : null),
	useConnectedAssistant: () => ({
		availability: 'available',
		draft: 'A question',
		pending: mockPending,
		ask: mockAsk,
		stop: mockStop,
		setDraft: jest.fn()
	})
}));

describe('connected assistant keyboard and destination', () => {
	beforeEach(() => {
		mockAvailable = true;
		mockPending = false;
		mockAsk.mockClear();
		mockStop.mockClear();
	});

	it('names the destination when there is no current scope and offers no composer', () => {
		mockAvailable = false;
		const initialFocus = document.activeElement;
		render(<ConnectedAssistant />);
		expect(screen.getByRole('region', { name: 'chatView.COMPANY_TITLE' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'chatView.COMPANY_TITLE' })).toBeTruthy();
		expect(screen.queryByRole('textbox')).toBeNull();
		expect(document.activeElement).toBe(initialFocus);
	});

	it('keeps focus on New chat if the user moved there before completion', () => {
		mockPending = true;
		const view = render(<ConnectedAssistant />);
		const other = screen.getByRole('button', { name: 'chatView.NEW_CHAT' });
		other.focus();
		mockPending = false;
		view.rerender(<ConnectedAssistant />);
		expect(document.activeElement).toBe(other);
	});

	it('keeps focus outside the assistant when access is withdrawn', () => {
		const content = () => (
			<>
				<button type="button">Elsewhere</button>
				<ConnectedAssistant />
			</>
		);
		const view = render(content());
		const other = screen.getByRole('button', { name: 'Elsewhere' });
		other.focus();
		mockAvailable = false;
		view.rerender(content());
		expect(screen.queryByRole('textbox')).toBeNull();
		expect(document.activeElement).toBe(other);
	});

	it('moves focus from the withdrawn composer to the unavailable section', () => {
		const view = render(<ConnectedAssistant />);
		screen.getByRole('textbox').focus();
		mockAvailable = false;
		view.rerender(<ConnectedAssistant />);
		expect(document.activeElement).toBe(screen.getByRole('region', { name: 'chatView.COMPANY_TITLE' }));
	});

	it('describes the destination and scope and keeps keyboard focus during the request', () => {
		const view = render(<ConnectedAssistant />);
		const input = screen.getByRole('textbox', { description: 'chatView.COMPANY_TITLE chatView.COMPANY_SCOPE' });
		input.focus();
		mockPending = true;
		view.rerender(<ConnectedAssistant />);
		expect((input as HTMLTextAreaElement).readOnly).toBe(true);
		expect(document.activeElement).toBe(input);
		screen.getByRole('button', { name: 'chatView.STOP' }).focus();
		mockPending = false;
		view.rerender(<ConnectedAssistant />);
		expect(document.activeElement).toBe(input);
	});

	it('prevents the Stop click from submitting again when the action becomes Send', () => {
		mockPending = true;
		const view = render(<ConnectedAssistant />);
		const stop = screen.getByRole('button', { name: 'chatView.STOP' });
		stop.focus();
		expect(fireEvent.click(stop)).toBe(false);
		mockPending = false;
		view.rerender(<ConnectedAssistant />);
		expect(mockStop).toHaveBeenCalledTimes(1);
		expect(mockAsk).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(screen.getByRole('textbox'));
	});
});
