/** @jest-environment jsdom */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

const mockChange = jest.fn();
const mockSendCodeAlone = jest.fn();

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
jest.mock('@/core/components/icons', () => ({ Check: () => null, Spinner: () => <i data-testid="spinner" /> }));
jest.mock('@/core/components/auth/auth-code-input', () => ({ AuthCodeInputField: () => null }));
jest.mock('@/core/components/settings/pages/profile/email-verification-panel', () => ({
	EmailVerificationPanel: () => null
}));
jest.mock('@/core/hooks/auth/use-email-verification-status', () => ({ useEmailVerificationStatus: () => undefined }));
jest.mock('@/core/hooks/queries/user-user.query', () => ({
	useUserQuery: () => ({ data: { id: 'user-1', email: 'ruth@example.com' } })
}));
jest.mock('@/core/services/client/api/auth/auth.service', () => ({
	authService: { sendCodeAlone: (...args: unknown[]) => mockSendCodeAlone(...args) }
}));
jest.mock('@/core/hooks/settings/use-account-email', () => ({
	useAccountEmail: () => ({
		user: { email: 'ruth@example.com', isEmailVerified: true },
		sendChangeCode: mockChange,
		isSendingChangeCode: false,
		confirmChange: jest.fn(),
		isConfirmingChange: false
	})
}));
jest.mock('@/core/hooks/settings/use-account-password', () => ({
	useAccountPassword: () => ({ savePassword: mockChange, isSavingPassword: false })
}));

import { EmailRow } from './email-row';
import { PasswordRow } from './password-row';

const USE_CODE = 'settings.sessions.USE_CODE';
const USE_PASSWORD = 'settings.sessions.USE_PASSWORD';
const SEND_CODE = 'settings.sessions.SEND_CODE';
const SEND_CODE_AGAIN = 'settings.sessions.SEND_CODE_AGAIN';
const TYPED_CODE = 'ABCD1234';

type RowCase = {
	Row: React.ComponentType;
	openLabel: string;
	saveLabel: string;
	fields: string[];
	newValue: string;
};

const EMAIL_CASE: RowCase = {
	Row: EmailRow,
	openLabel: 'settings.profile.EMAIL_CHANGE',
	saveLabel: 'common.CONTINUE',
	fields: ['settings.profile.EMAIL_NEW'],
	newValue: 'ruth.new@example.com'
};

const PASSWORD_CASE: RowCase = {
	Row: PasswordRow,
	openLabel: 'settings.profile.PASSWORD_SET',
	saveLabel: 'settings.profile.PASSWORD_SAVE',
	fields: ['settings.profile.PASSWORD_NEW', 'settings.profile.PASSWORD_CONFIRM'],
	newValue: 'new-password'
};

function refusal(code: string, acceptsEmailCode?: boolean) {
	return { response: { status: 400, data: { statusCode: 400, code, acceptsEmailCode } } };
}

function passwordField() {
	return screen.queryByLabelText('settings.profile.CURRENT_PASSWORD') as HTMLInputElement | null;
}

function codeField() {
	return screen.queryByLabelText('settings.sessions.CODE_LABEL') as HTMLInputElement | null;
}

function typeIn(field: HTMLInputElement | null, value: string) {
	fireEvent.change(field as HTMLInputElement, { target: { value } });
}

async function press(label: string) {
	await act(async () => {
		fireEvent.click(screen.getByText(label));
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
}

function descriptionOf(field: HTMLInputElement | null): string {
	const ids = field?.getAttribute('aria-describedby')?.split(' ') ?? [];
	return ids.map((id) => document.getElementById(id)?.textContent).join(' ');
}

describe.each([
	['the e-mail row', EMAIL_CASE],
	['the password row', PASSWORD_CASE]
])('the e-mailed code in %s', (_name, { Row, openLabel, saveLabel, fields, newValue }) => {
	async function saveUntilRefused(failure: unknown) {
		mockChange.mockRejectedValueOnce(failure);
		render(<Row />);
		fireEvent.click(screen.getByText(openLabel));
		for (const field of fields) {
			typeIn(screen.getByLabelText(field) as HTMLInputElement, newValue);
		}
		await press(saveLabel);
	}

	beforeEach(() => {
		mockChange.mockReset();
		mockSendCodeAlone.mockReset();
		mockSendCodeAlone.mockResolvedValue({ data: { status: 200 } });
	});

	it('is not offered by an API that does not say it takes one', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED'));

		expect(passwordField()).toBeTruthy();
		expect(screen.getByText('settings.profile.CURRENT_PASSWORD_NEEDED')).toBeTruthy();
		expect(screen.queryByText(USE_CODE)).toBeNull();
	});

	it('is offered under the password, in a sentence that names both ways', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED', true));

		expect(document.activeElement).toBe(passwordField());
		expect(descriptionOf(passwordField())).toBe('settings.profile.CURRENT_PASSWORD_OR_CODE_NEEDED');
		expect(screen.getByText(USE_CODE)).toBeTruthy();
	});

	it('goes to the address the account has, once the person presses the button', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED', true));

		await press(USE_CODE);

		expect(passwordField()).toBeNull();
		expect(document.activeElement).toBe(codeField());
		expect(descriptionOf(codeField())).toContain('settings.sessions.CODE_HINT {"email":"ruth@example.com"}');
		expect(mockSendCodeAlone).not.toHaveBeenCalled();

		await press(SEND_CODE);

		expect(mockSendCodeAlone.mock.calls).toEqual([['ruth@example.com']]);
		expect(descriptionOf(codeField())).toContain('settings.sessions.CODE_SENT {"email":"ruth@example.com"}');
		expect(screen.getByText(SEND_CODE_AGAIN)).toBeTruthy();
		expect(document.activeElement).toBe(codeField());
	});

	it('is sent with the change instead of the password typed before', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED', true));
		typeIn(passwordField(), 'typed-password');
		await press(USE_CODE);
		typeIn(codeField(), TYPED_CODE);
		mockChange.mockResolvedValueOnce(undefined);

		await press(saveLabel);

		expect(mockChange.mock.calls).toEqual([[newValue], [newValue, undefined, TYPED_CODE]]);
		expect(codeField()).toBeNull();
	});

	it('gives way to the password when the person goes back to it', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED', true));
		await press(USE_CODE);
		typeIn(codeField(), TYPED_CODE);

		await press(USE_PASSWORD);

		expect(document.activeElement).toBe(passwordField());
		typeIn(passwordField(), 'typed-password');
		mockChange.mockResolvedValueOnce(undefined);
		await press(saveLabel);
		expect(mockChange).toHaveBeenLastCalledWith(newValue, 'typed-password');
	});

	it('is the only way for an account without a password', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));

		expect(document.activeElement).toBe(codeField());
		expect(screen.queryByRole('alert')).toBeNull();
		expect(passwordField()).toBeNull();
		expect(screen.queryByText(USE_PASSWORD)).toBeNull();
		expect(mockSendCodeAlone).not.toHaveBeenCalled();
	});

	it('says a wrong or expired one changed nothing, and lets the person ask for a new one', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		await press(SEND_CODE);
		typeIn(codeField(), TYPED_CODE);
		mockChange.mockRejectedValueOnce(refusal('CURRENT_EMAIL_CODE_INVALID', true));

		await press(saveLabel);

		expect(screen.getByRole('alert').textContent).toBe('settings.profile.CURRENT_EMAIL_CODE_WRONG');
		expect(codeField()?.getAttribute('aria-invalid')).toBe('true');
		expect(descriptionOf(codeField())).toContain('settings.profile.CURRENT_EMAIL_CODE_WRONG');
		expect(document.activeElement).toBe(codeField());

		await press(SEND_CODE_AGAIN);

		expect(mockSendCodeAlone).toHaveBeenCalledTimes(2);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('is waited for while the field is empty', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));

		await press(saveLabel);

		expect(mockChange).toHaveBeenCalledTimes(1);
		expect(screen.getByRole('alert').textContent).toBe('settings.profile.CURRENT_EMAIL_CODE_NEEDED');
	});

	it('says why it was not sent after too many tries', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		mockSendCodeAlone.mockRejectedValueOnce({ response: { status: 429 } });

		await press(SEND_CODE);

		const message = 'settings.sessions.CODE_NOT_SENT {"reason":"toasts.REASONS.TOO_MANY"}';
		expect(screen.getByRole('alert').textContent).toBe(message);
		expect(screen.getByText(SEND_CODE)).toBeTruthy();
	});

	it('is asked for once while it is on its way', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		mockSendCodeAlone.mockReturnValueOnce(new Promise(() => undefined));

		await press(SEND_CODE);

		const button = screen.getByText(SEND_CODE).closest('button') as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(screen.getByTestId('spinner')).toBeTruthy();
	});

	it('leaves the focus alone when it goes out after the person went back to the password', async () => {
		await saveUntilRefused(refusal('CURRENT_PASSWORD_REQUIRED', true));
		await press(USE_CODE);
		let answer: () => void = () => undefined;
		const sending = new Promise<void>((resolve) => {
			answer = resolve;
		});
		mockSendCodeAlone.mockReturnValueOnce(sending);
		await press(SEND_CODE);
		await press(USE_PASSWORD);
		const newValueField = screen.getByLabelText(fields[0]) as HTMLInputElement;
		newValueField.focus();

		await act(async () => {
			answer();
			await new Promise((resolve) => setTimeout(resolve, 0));
		});

		expect(document.activeElement).toBe(newValueField);
	});

	it('is forgotten when the change is given up', async () => {
		await saveUntilRefused(refusal('CURRENT_EMAIL_CODE_REQUIRED', true));
		typeIn(codeField(), TYPED_CODE);

		await press('common.CANCEL');

		fireEvent.click(screen.getByText(openLabel));
		expect(codeField()).toBeNull();
	});
});
