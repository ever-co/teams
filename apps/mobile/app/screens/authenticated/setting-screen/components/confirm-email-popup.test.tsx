import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import ConfirmEmailPopup from './confirm-email-popup';

const mockVerifyChangeEmail = jest.fn();
const mockResendVerifyCode = jest.fn();
const mockUpdateUserFromAPI = jest.fn();

jest.mock('../../../../theme', () => ({
	colors: {
		primary: '#000',
		background: '#fff',
		secondary: '#666',
		error: '#f00'
	},
	typography: {
		primary: {
			semiBold: 'semiBold'
		}
	},
	useAppTheme: () => ({
		dark: false,
		colors: {
			primary: '#000',
			background: '#fff',
			secondary: '#666',
			error: '#f00'
		}
	})
}));

jest.mock('../../../../i18n', () => ({
	translate: (key: string) => key
}));

jest.mock('../../../../services/hooks/features/use-user', () => ({
	useUser: () => ({
		resendVerifyCode: mockResendVerifyCode,
		verifyChangeEmail: mockVerifyChangeEmail
	})
}));

jest.mock('../../../../services/hooks/features/use-authentificate-user', () => ({
	__esModule: true,
	default: () => ({
		updateUserFromAPI: mockUpdateUserFromAPI
	})
}));

jest.mock('../../../../components/code-input', () => {
	const React = require('react');
	const { TextInput } = require('react-native');
	return {
		CodeInput: ({ onChange }: { onChange: (code: string) => void }) =>
			React.createElement(TextInput, { testID: 'mock-code-input', onChangeText: onChange })
	};
});

jest.mock('../../../../components', () => {
	const React = require('react');
	const { TouchableOpacity } = require('react-native');
	return {
		Button: ({ children, onPress }: any) => React.createElement(TouchableOpacity, { onPress }, children)
	};
});

describe('ConfirmEmailPopup', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockVerifyChangeEmail.mockResolvedValue({ response: { ok: true, status: 202 } });
	});

	it('normalizes a lowercase confirmation code to uppercase before verifying', async () => {
		const onDismiss = jest.fn();
		const { getByTestId, getByText } = await render(
			<ConfirmEmailPopup visible={true} onDismiss={onDismiss} newEmail="user@example.com" />
		);

		await fireEvent.changeText(getByTestId('mock-code-input'), 'ab12cd34');
		await fireEvent.press(getByText('common.confirm'));

		expect(mockVerifyChangeEmail).toHaveBeenCalledWith('AB12CD34');
	});
});
