/** @jest-environment jsdom */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

const mockSendChangeCode = jest.fn();

jest.mock('next-intl', () => ({
	useTranslations: () => {
		const t = (key: string, values?: Record<string, unknown>) => {
			if (!values) {
				return key;
			}
			return `${key} ${JSON.stringify(values)}`;
		};
		t.rich = (key: string, tags: { link: (words: string) => React.ReactNode }) => tags.link(key);
		return t;
	}
}));
jest.mock('next/link', () => ({
	__esModule: true,
	default: ({ href, children }: { href: string; children?: React.ReactNode }) => <a href={href}>{children}</a>
}));
jest.mock('@/core/components/icons', () => ({ Spinner: () => null }));
jest.mock('@/core/components/auth/auth-code-input', () => ({
	AuthCodeInputField: React.forwardRef(function CodeField() {
		return <input aria-label="code" />;
	})
}));
jest.mock('@/core/components/settings/pages/profile/email-verification-panel', () => ({
	EmailVerificationPanel: () => null
}));
jest.mock('@/core/hooks/auth/use-email-verification-status', () => ({ useEmailVerificationStatus: () => undefined }));
jest.mock('@/core/hooks/settings/use-account-email', () => ({
	useAccountEmail: () => ({
		user: { email: 'ruth@example.com', isEmailVerified: true },
		sendChangeCode: mockSendChangeCode,
		isSendingChangeCode: false,
		confirmChange: jest.fn(),
		isConfirmingChange: false
	})
}));

import { EmailRow } from './email-row';

const NEW_ADDRESS = 'ruth.new@example.com';
const REQUIRED = { response: { status: 400, data: { statusCode: 400, code: 'CURRENT_PASSWORD_REQUIRED' } } };
const INVALID = { response: { status: 400, data: { statusCode: 400, code: 'CURRENT_PASSWORD_INVALID' } } };

function addressField() {
	return screen.getByLabelText('settings.profile.EMAIL_NEW') as HTMLInputElement;
}

function currentPasswordField() {
	return screen.queryByLabelText('settings.profile.CURRENT_PASSWORD') as HTMLInputElement | null;
}

async function press(label: string) {
	await act(async () => {
		fireEvent.click(screen.getByText(label));
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
}

async function sendAddress() {
	render(<EmailRow />);
	fireEvent.click(screen.getByText('settings.profile.EMAIL_CHANGE'));
	fireEvent.change(addressField(), { target: { value: NEW_ADDRESS } });
	await press('common.CONTINUE');
}

async function sendAddressUntilAsked() {
	mockSendChangeCode.mockRejectedValueOnce(REQUIRED);
	await sendAddress();
}

function typeCurrentPassword(value: string) {
	fireEvent.change(currentPasswordField() as HTMLInputElement, { target: { value } });
}

describe('EmailRow', () => {
	beforeEach(() => mockSendChangeCode.mockReset());

	it('goes from the address to the code without a password where the API asks for none', async () => {
		mockSendChangeCode.mockResolvedValue(undefined);

		await sendAddress();

		expect(mockSendChangeCode.mock.calls).toEqual([[NEW_ADDRESS]]);
		expect(screen.getByLabelText('code')).toBeTruthy();
		expect(currentPasswordField()).toBeNull();
	});

	it('shows any other refusal without the field', async () => {
		mockSendChangeCode.mockRejectedValue({ response: { status: 409 } });

		await sendAddress();

		expect(screen.getByRole('alert').textContent).toContain('settings.profile.EMAIL_SEND_FAILED');
		expect(currentPasswordField()).toBeNull();
	});

	it('keeps the address, shows the field with the focus, then sends the same request with it', async () => {
		await sendAddressUntilAsked();
		expect(addressField().value).toBe(NEW_ADDRESS);
		expect(document.activeElement).toBe(currentPasswordField());
		mockSendChangeCode.mockResolvedValueOnce(undefined);
		typeCurrentPassword('typed-password');

		await press('common.CONTINUE');

		expect(mockSendChangeCode.mock.calls).toEqual([[NEW_ADDRESS], [NEW_ADDRESS, 'typed-password']]);
		expect(screen.getByLabelText('code')).toBeTruthy();
	});

	it('says a wrong password is wrong at the field', async () => {
		await sendAddressUntilAsked();
		mockSendChangeCode.mockRejectedValueOnce(INVALID);
		typeCurrentPassword('not-it');

		await press('common.CONTINUE');

		expect(screen.getByRole('alert').textContent).toBe('settings.profile.CURRENT_PASSWORD_WRONG');
		expect(addressField().getAttribute('aria-invalid')).toBeNull();
		expect(document.activeElement).toBe(currentPasswordField());
	});

	it('sends nothing while the field is empty', async () => {
		await sendAddressUntilAsked();

		await press('common.CONTINUE');

		expect(mockSendChangeCode).toHaveBeenCalledTimes(1);
		expect(screen.getByRole('alert').textContent).toBe('settings.profile.CURRENT_PASSWORD_NEEDED');
	});

	it('asks for it again, empty, when a new code is wanted', async () => {
		await sendAddressUntilAsked();
		mockSendChangeCode.mockResolvedValueOnce(undefined);
		typeCurrentPassword('typed-password');
		await press('common.CONTINUE');
		mockSendChangeCode.mockRejectedValueOnce(REQUIRED);

		await press('notifications.NOTICES.VERIFY_RESEND');

		expect(mockSendChangeCode).toHaveBeenLastCalledWith(NEW_ADDRESS);
		expect(addressField().value).toBe(NEW_ADDRESS);
		expect(currentPasswordField()?.value).toBe('');
		expect(document.activeElement).toBe(currentPasswordField());
	});

	it('forgets it when the change is given up', async () => {
		await sendAddressUntilAsked();
		typeCurrentPassword('typed-password');

		await press('common.CANCEL');

		fireEvent.click(screen.getByText('settings.profile.EMAIL_CHANGE'));
		expect(currentPasswordField()).toBeNull();
	});
});
