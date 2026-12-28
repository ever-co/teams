/* eslint-disable react-native/no-color-literals */
import React from 'react';
import { StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { translate } from '../../../../i18n';
import type { CurrentPasswordProblem } from '../../../../services/account/current-password';
import type { CurrentPasswordAsk } from '../../../../services/hooks/features/use-current-password-ask';
import { typography, useAppTheme } from '../../../../theme';

interface CurrentPasswordFieldProps {
	currentPassword: CurrentPasswordAsk;
	/** The look of the form's own fields. */
	inputStyle: TextStyle;
}

function noteOf(problem: CurrentPasswordProblem | null): string {
	if (problem === 'wrong') {
		return translate('settingScreen.contact.currentPasswordWrong');
	}
	if (problem === 'tooMany') {
		return translate('settingScreen.contact.currentPasswordTooMany');
	}
	if (problem === 'notSent') {
		return translate('settingScreen.contact.emailCodeNotSent');
	}
	return translate('settingScreen.contact.currentPasswordNeeded');
}

/** The current password of a change of address, shown only once the API asked for it. */
export function CurrentPasswordField({ currentPassword, inputStyle }: CurrentPasswordFieldProps) {
	const { colors } = useAppTheme();
	const { inputRef, isAsked, problem, type, value } = currentPassword;
	const label = translate('settingScreen.contact.currentPassword');

	if (!isAsked) {
		return null;
	}

	let borderColor = '#DCE4E8';
	let noteColor = colors.tertiary;
	if (problem) {
		borderColor = 'red';
		noteColor = 'red';
	}

	return (
		<View>
			<TextInput
				ref={inputRef}
				style={[inputStyle, { color: colors.primary, borderColor }]}
				placeholderTextColor={'#7B8089'}
				placeholder={label}
				accessibilityLabel={label}
				secureTextEntry
				autoComplete="current-password"
				textContentType="password"
				autoCorrect={false}
				autoCapitalize="none"
				value={value}
				onChangeText={type}
			/>
			<Text accessibilityLiveRegion="polite" style={[styles.note, { color: noteColor }]}>
				{noteOf(problem)}
			</Text>
			<Text style={[styles.note, { color: colors.tertiary }]}>
				{translate('settingScreen.contact.currentPasswordUnknown')}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	note: {
		fontFamily: typography.primary.medium,
		fontSize: 12,
		marginTop: 5
	}
});
