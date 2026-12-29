import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { IUser } from '../../../../services/interfaces/IUserData';
import UpdateContactForm from './contact-info-form';

const mockChangeUserEmail = jest.fn();
const mockSendCodeAloneRequest = jest.fn();

jest.mock('../../../../services/hooks/features/use-user', () => ({
	useUser: () => ({ allUsers: [], changeUserEmail: (...args: unknown[]) => mockChangeUserEmail(...args) })
}));
jest.mock('../../../../services/client/requests/auth', () => ({
	sendCodeAloneRequest: (email: string) => mockSendCodeAloneRequest(email)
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
const CODE_FIELD = 'settingScreen.contact.emailCode';
const USE_CODE = 'settingScreen.contact.emailCodeUse';
const USE_PASSWORD = 'settingScreen.contact.emailCodeUsePassword';
const SEND_CODE = 'settingScreen.contact.emailCodeSend';
const SEND_AGAIN = 'settingScreen.contact.emailCodeSendAgain';
const CODE_SENT = { data: { status: 200 }, response: { ok: true, status: 200 } };
const user = { id: 'user-1', email: 'ruth@example.com', phoneNumber: '' } as IUser;
const dismiss = jest.fn();

function refusal(status: number, code?: string) {
	return { data: { statusCode: status, code }, response: { ok: false, status } };
}

/** A refusal of an API that takes the code e-mailed to the current address. */
function refusalTakingCode(code: string) {
	return { data: { statusCode: 400, code, acceptsEmailCode: true }, response: { ok: false, status: 400 } };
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

async function saveUntilRefusedWith(code: string, field: string) {
	mockChangeUserEmail.mockResolvedValueOnce(refusalTakingCode(code));
	await openNewAddress();
	await save();
	await waitFor(() => expect(screen.getByLabelText(field)).toBeTruthy());
}

async function press(label: string) {
	await fireEvent.press(screen.getByText(label));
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

	it('says at the field that a change without an answer was not sent', async () => {
		await saveUntilAsked();
		mockChangeUserEmail.mockRejectedValueOnce(new Error('offline'));
		await fireEvent.changeText(screen.getByLabelText(PASSWORD_FIELD), 'typed-password');

		await save();

		await waitFor(() => expect(screen.getByText('settingScreen.contact.emailCodeNotSent')).toBeTruthy());
	});

	it('sends one change when Save is pressed twice', async () => {
		let answer: (value: unknown) => void = () => undefined;
		mockChangeUserEmail.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
		await openNewAddress();

		// A press is over once its request is answered: the second one comes before that.
		const firstPress = save();
		await waitFor(() => expect(mockChangeUserEmail).toHaveBeenCalledTimes(1));
		await save();
		answer(ACCEPTED);
		await firstPress;

		await waitFor(() => expect(screen.getByText('code popup')).toBeTruthy());
		expect(mockChangeUserEmail).toHaveBeenCalledTimes(1);
	});
});

describe('the code e-mailed to the current address, in the Contact sheet', () => {
	beforeEach(() => {
		mockChangeUserEmail.mockReset();
		mockSendCodeAloneRequest.mockReset();
		mockSendCodeAloneRequest.mockResolvedValue(CODE_SENT);
		dismiss.mockReset();
	});

	it('is not offered by an API that does not say it takes one', async () => {
		await saveUntilAsked();

		expect(screen.queryByText(USE_CODE)).toBeNull();
		expect(screen.queryByText(SEND_CODE)).toBeNull();
	});

	it('is offered under the password and sent to the current address only once asked for', async () => {
		await saveUntilRefusedWith('CURRENT_PASSWORD_REQUIRED', PASSWORD_FIELD);

		await press(USE_CODE);

		expect(screen.queryByLabelText(PASSWORD_FIELD)).toBeNull();
		const field = screen.getByLabelText(CODE_FIELD);
		expect(field.props.secureTextEntry).toBe(false);
		expect(field.props.autoComplete).toBe('one-time-code');
		expect(mockSendCodeAloneRequest).not.toHaveBeenCalled();

		await press(SEND_CODE);

		await waitFor(() => expect(screen.getByText(SEND_AGAIN)).toBeTruthy());
		expect(mockSendCodeAloneRequest.mock.calls).toEqual([[user.email]]);
	});

	it('confirms the change in place of the password', async () => {
		await saveUntilRefusedWith('CURRENT_PASSWORD_REQUIRED', PASSWORD_FIELD);
		await fireEvent.changeText(screen.getByLabelText(PASSWORD_FIELD), 'typed-password');
		await press(USE_CODE);
		await press(SEND_CODE);
		mockChangeUserEmail.mockResolvedValueOnce(ACCEPTED);
		await fireEvent.changeText(screen.getByLabelText(CODE_FIELD), ' ab12cd34 ');

		await save();

		await waitFor(() => expect(screen.getByText('code popup')).toBeTruthy());
		expect(mockChangeUserEmail.mock.calls).toEqual([[NEW_ADDRESS], [NEW_ADDRESS, undefined, 'AB12CD34']]);
	});

	it('leads back to the password, which is then sent alone', async () => {
		await saveUntilRefusedWith('CURRENT_PASSWORD_REQUIRED', PASSWORD_FIELD);
		await press(USE_CODE);
		await fireEvent.changeText(screen.getByLabelText(CODE_FIELD), 'AB12CD34');

		await press(USE_PASSWORD);

		expect(screen.getByLabelText(PASSWORD_FIELD).props.value).toBe('');
		mockChangeUserEmail.mockResolvedValueOnce(ACCEPTED);
		await fireEvent.changeText(screen.getByLabelText(PASSWORD_FIELD), 'typed-password');
		await save();
		expect(mockChangeUserEmail.mock.calls[1]).toEqual([NEW_ADDRESS, 'typed-password']);
	});

	it('is the only way for an account without a password', async () => {
		await saveUntilRefusedWith('CURRENT_EMAIL_CODE_REQUIRED', CODE_FIELD);

		expect(screen.getByText('settingScreen.contact.emailCodeNeeded')).toBeTruthy();
		expect(screen.queryByText(USE_PASSWORD)).toBeNull();
	});

	it('keeps the proof it sent on screen until the answer comes', async () => {
		await saveUntilRefusedWith('CURRENT_PASSWORD_REQUIRED', PASSWORD_FIELD);
		await press(USE_CODE);
		await fireEvent.changeText(screen.getByLabelText(CODE_FIELD), 'WRONG123');
		let answer: (refused: unknown) => void = () => undefined;
		mockChangeUserEmail.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
		const savePress = save();
		await waitFor(() => expect(mockChangeUserEmail).toHaveBeenCalledTimes(2));

		await press(USE_PASSWORD);
		await press(SEND_CODE);
		answer(refusalTakingCode('CURRENT_EMAIL_CODE_INVALID'));
		await savePress;

		expect(screen.getByLabelText(CODE_FIELD)).toBeTruthy();
		expect(screen.getByText('settingScreen.contact.emailCodeWrong')).toBeTruthy();
		expect(mockSendCodeAloneRequest).not.toHaveBeenCalled();
	});

	it('says that a code is wrong or expired, and sends a new one on request', async () => {
		await saveUntilRefusedWith('CURRENT_EMAIL_CODE_REQUIRED', CODE_FIELD);
		await press(SEND_CODE);
		await waitFor(() => expect(screen.getByText(SEND_AGAIN)).toBeTruthy());
		mockChangeUserEmail.mockResolvedValueOnce(refusalTakingCode('CURRENT_EMAIL_CODE_INVALID'));
		await fireEvent.changeText(screen.getByLabelText(CODE_FIELD), 'WRONG123');

		await save();

		await waitFor(() => expect(screen.getByText('settingScreen.contact.emailCodeWrong')).toBeTruthy());
		expect(screen.queryByText('code popup')).toBeNull();

		await press(SEND_AGAIN);

		await waitFor(() => expect(screen.getByText('settingScreen.contact.emailCodeSent')).toBeTruthy());
		expect(mockSendCodeAloneRequest).toHaveBeenCalledTimes(2);
		expect(screen.getByLabelText(CODE_FIELD).props.value).toBe('');
	});

	it.each([
		[429, 'settingScreen.contact.currentPasswordTooMany'],
		[500, 'settingScreen.contact.emailCodeNotSent']
	])('says why no code went out after a %i', async (status, sentence) => {
		mockSendCodeAloneRequest.mockResolvedValue(refusal(status));
		await saveUntilRefusedWith('CURRENT_EMAIL_CODE_REQUIRED', CODE_FIELD);

		await press(SEND_CODE);

		await waitFor(() => expect(screen.getByText(sentence)).toBeTruthy());
		expect(screen.getByText(SEND_CODE)).toBeTruthy();
	});
});
