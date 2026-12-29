import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { IUser } from '../../../../services/interfaces/IUserData';
import UpdateContactForm from './contact-info-form';

const mockChangeUserEmail = jest.fn();

jest.mock('../../../../services/hooks/features/use-user', () => ({
	useUser: () => ({ allUsers: [], changeUserEmail: (...args: unknown[]) => mockChangeUserEmail(...args) })
}));
jest.mock('./confirm-email-popup', () => {
	const { Text } = jest.requireActual('react-native');
	return {
		__esModule: true,
		default: ({ visible }: { visible: boolean }) => {
			if (!visible) {
				return null;
			}
			return <Text>code popup</Text>;
		}
	};
});
jest.mock('../../../../theme', () => ({
	...jest.requireActual('../../../../theme/typography'),
	useAppTheme: () => ({ dark: false, colors: { primary: '#111', tertiary: '#666', background: '#fff' } })
}));
jest.mock('../../../../i18n', () => ({ translate: (key: string) => key }));

const NEW_ADDRESS = 'ruth.new@example.com';
const PASSWORD_FIELD = 'settingScreen.contact.currentPassword';
const ACCEPTED = { data: { status: 200 }, response: { ok: true, status: 201 } };
const user = { id: 'user-1', email: 'ruth@example.com', phoneNumber: '' } as IUser;
const dismiss = jest.fn();

function refusal(status: number, code?: string) {
	return { data: { statusCode: status, code }, response: { ok: false, status } };
}

async function openNewAddress() {
	await render(
		<UpdateContactForm user={user} onDismiss={dismiss} onUpdateContactInfo={jest.fn()} onChangeSnap={jest.fn()} />
	);
	await fireEvent.press(screen.getByText('common.edit'));
	await fireEvent.changeText(
		screen.getByPlaceholderText('settingScreen.contact.emailPlaceholder'),
		NEW_ADDRESS
	);
	await fireEvent.press(screen.getByText('common.save'));
}

function flexBasisAbove(element: ReturnType<typeof screen.getByText>) {
	const values: unknown[] = [];
	let parent = element.parent;
	while (parent) {
		values.push(StyleSheet.flatten(parent.props.style)?.flexBasis);
		parent = parent.parent;
	}
	return values;
}

async function save() {
	await fireEvent.press(screen.getByText('common.save'));
}

async function saveUntilAsked() {
	mockChangeUserEmail.mockResolvedValueOnce(refusal(400, 'CURRENT_PASSWORD_REQUIRED'));
	await openNewAddress();
	await save();
	await waitFor(() => expect(screen.getByLabelText(PASSWORD_FIELD)).toBeTruthy());
}

describe('the change of address of the Contact sheet', () => {
	beforeEach(() => {
		mockChangeUserEmail.mockReset();
		dismiss.mockReset();
	});

	it('asks for the code without a password where the API wants none', async () => {
		mockChangeUserEmail.mockResolvedValue(ACCEPTED);
		await openNewAddress();
		expect(screen.queryByLabelText(PASSWORD_FIELD)).toBeNull();

		await save();

		await waitFor(() => expect(screen.getByText('code popup')).toBeTruthy());
		expect(mockChangeUserEmail.mock.calls).toEqual([[NEW_ADDRESS]]);
		expect(dismiss).toHaveBeenCalledTimes(1);
	});

	it('keeps the address and shows a masked field when the API asks for the password', async () => {
		await saveUntilAsked();

		const field = screen.getByLabelText(PASSWORD_FIELD);
		expect(field.props.secureTextEntry).toBe(true);
		expect(field.props.autoComplete).toBe('current-password');
		expect(screen.getByDisplayValue(NEW_ADDRESS)).toBeTruthy();
		expect(screen.getByText('settingScreen.contact.currentPasswordNeeded')).toBeTruthy();
		expect(screen.getByText('settingScreen.contact.currentPasswordUnknown')).toBeTruthy();
		expect(screen.queryByText('code popup')).toBeNull();
		expect(dismiss).not.toHaveBeenCalled();
	});

	it('keeps the fields and the buttons as tall as their content, in a browser too', async () => {
		await saveUntilAsked();

		expect(flexBasisAbove(screen.getByLabelText(PASSWORD_FIELD))).toContain('auto');
		expect(flexBasisAbove(screen.getByText('common.save'))).toContain('auto');
	});

	it('sends the same change again with the password', async () => {
		await saveUntilAsked();
		mockChangeUserEmail.mockResolvedValueOnce(ACCEPTED);
		await fireEvent.changeText(screen.getByLabelText(PASSWORD_FIELD), 'typed-password');

		await save();

		await waitFor(() => expect(screen.getByText('code popup')).toBeTruthy());
		expect(mockChangeUserEmail.mock.calls).toEqual([[NEW_ADDRESS], [NEW_ADDRESS, 'typed-password']]);
		expect(screen.queryByLabelText(PASSWORD_FIELD)).toBeNull();
	});

	it.each([
		['a wrong password', refusal(400, 'CURRENT_PASSWORD_INVALID'), 'settingScreen.contact.currentPasswordWrong'],
		['too many tries', refusal(429), 'settingScreen.contact.currentPasswordTooMany'],
		['another refusal', refusal(400), 'settingScreen.contact.emailCodeNotSent']
	])('says %s at the field and opens no code popup', async (_case, answer, sentence) => {
		await saveUntilAsked();
		mockChangeUserEmail.mockResolvedValueOnce(answer);
		await fireEvent.changeText(screen.getByLabelText(PASSWORD_FIELD), 'typed-password');

		await save();

		await waitFor(() => expect(screen.getByText(sentence)).toBeTruthy());
		expect(StyleSheet.flatten(screen.getByLabelText(PASSWORD_FIELD).props.style).borderColor).toBe('red');
		expect(screen.queryByText('code popup')).toBeNull();
	});

	it('sends nothing while the field is empty', async () => {
		await saveUntilAsked();

		await save();

		expect(mockChangeUserEmail).toHaveBeenCalledTimes(1);
	});
});
