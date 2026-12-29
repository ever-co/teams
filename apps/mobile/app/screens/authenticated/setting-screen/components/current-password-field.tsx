/* eslint-disable react-native/no-color-literals */
import React from 'react';
import {
	ActivityIndicator,
	StyleSheet,
	Text,
	TextInput,
	TextInputProps,
	TextStyle,
	TouchableOpacity,
	View
} from 'react-native';
import { translate } from '../../../../i18n';
import type { CurrentPasswordProblem } from '../../../../services/account/current-password';
import type { CurrentPasswordAsk } from '../../../../services/hooks/features/use-current-password-ask';
import { typography, useAppTheme } from '../../../../theme';

interface CurrentPasswordFieldProps {
	currentPassword: CurrentPasswordAsk;
	/** The look of the form's own fields. */
	inputStyle: TextStyle;
	/** The proof on screen was sent with the change: it stays until the answer, which is about it, comes. */
	isSaving: boolean;
}

const PASSWORD_INPUT: TextInputProps = {
	secureTextEntry: true,
	autoComplete: 'current-password',
	textContentType: 'password',
	autoCapitalize: 'none'
};

const EMAIL_CODE_INPUT: TextInputProps = {
	secureTextEntry: false,
	autoComplete: 'one-time-code',
	textContentType: 'oneTimeCode',
	autoCapitalize: 'characters'
};

function passwordNoteOf(problem: CurrentPasswordProblem | null): string {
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

function emailCodeNoteOf({ problem, emailCode }: CurrentPasswordAsk): string {
	if (problem === 'wrong') {
		return translate('settingScreen.contact.emailCodeWrong');
	}
	if (problem === 'tooMany') {
		return translate('settingScreen.contact.currentPasswordTooMany');
	}
	if (problem === 'codeNotSent') {
		return translate('settingScreen.contact.emailCodeNotSent');
	}
	if (problem === 'notSent') {
		return translate('settingScreen.contact.emailNotChanged');
	}
	if (emailCode.isSent) {
		return translate('settingScreen.contact.emailCodeSent', { email: emailCode.address });
	}
	return translate('settingScreen.contact.emailCodeNeeded', { email: emailCode.address });
}

interface TextButtonProps {
	label: string;
	onPress: () => unknown;
	isDisabled: boolean;
	isBusy?: boolean;
}

function TextButton({ label, onPress, isDisabled, isBusy = false }: TextButtonProps) {
	const { colors } = useAppTheme();
	return (
		<TouchableOpacity
			accessibilityRole="button"
			accessibilityState={{ disabled: isDisabled, busy: isBusy }}
			disabled={isDisabled}
			onPress={onPress}
			style={[styles.textButton, isDisabled && styles.disabled]}
		>
			<Text style={[styles.textButtonLabel, { color: colors.secondary }]}>{label}</Text>
			{isBusy && <ActivityIndicator size="small" color={colors.secondary} />}
		</TouchableOpacity>
	);
}

/** Sends the code to the address the account has now, and leads from the password to the code and back. */
function EmailCodeActions({
	currentPassword,
	isSaving
}: Pick<CurrentPasswordFieldProps, 'currentPassword' | 'isSaving'>) {
	const { emailCode, hasChoice, sendEmailCode, switchWay, usesEmailCode } = currentPassword;
	const isDisabled = isSaving || emailCode.isSending;

	let sendLabel = translate('settingScreen.contact.emailCodeSend');
	if (emailCode.isSent) {
		sendLabel = translate('settingScreen.contact.emailCodeSendAgain');
	}
	let switchLabel = translate('settingScreen.contact.emailCodeUse');
	if (usesEmailCode) {
		switchLabel = translate('settingScreen.contact.emailCodeUsePassword');
	}

	return (
		<View style={styles.actions}>
			{usesEmailCode && (
				<TextButton
					label={sendLabel}
					onPress={sendEmailCode}
					isDisabled={isDisabled}
					isBusy={emailCode.isSending}
				/>
			)}
			{hasChoice && <TextButton label={switchLabel} onPress={switchWay} isDisabled={isDisabled} />}
		</View>
	);
}

/**
 * The current password of a change of address, shown only once the API asked for it, or the code e-mailed to the
 * current address where the API takes it in place of the password.
 */
export function CurrentPasswordField({ currentPassword, inputStyle, isSaving }: CurrentPasswordFieldProps) {
	const { colors } = useAppTheme();
	const { hasChoice, inputRef, isAsked, problem, type, usesEmailCode, value } = currentPassword;

	if (!isAsked) {
		return null;
	}

	let label = translate('settingScreen.contact.currentPassword');
	let note = passwordNoteOf(problem);
	let input = PASSWORD_INPUT;
	if (usesEmailCode) {
		label = translate('settingScreen.contact.emailCode');
		note = emailCodeNoteOf(currentPassword);
		input = EMAIL_CODE_INPUT;
	}

	let borderColor = '#DCE4E8';
	let noteColor = colors.tertiary;
	if (problem) {
		borderColor = 'red';
		noteColor = 'red';
	}

	const isPasswordTheOnlyWay = !usesEmailCode && !hasChoice;

	return (
		<View>
			<TextInput
				ref={inputRef}
				style={[inputStyle, { color: colors.primary, borderColor }]}
				placeholderTextColor={'#7B8089'}
				placeholder={label}
				accessibilityLabel={label}
				autoCorrect={false}
				value={value}
				onChangeText={type}
				{...input}
			/>
			<Text accessibilityLiveRegion="polite" style={[styles.note, { color: noteColor }]}>
				{note}
			</Text>
			{isPasswordTheOnlyWay ? (
				<Text style={[styles.note, { color: colors.tertiary }]}>
					{translate('settingScreen.contact.currentPasswordUnknown')}
				</Text>
			) : (
				<EmailCodeActions currentPassword={currentPassword} isSaving={isSaving} />
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	actions: {
		columnGap: 16,
		flexDirection: 'row',
		flexWrap: 'wrap',
		justifyContent: 'space-between',
		marginTop: 4
	},
	disabled: {
		opacity: 0.7
	},
	note: {
		fontFamily: typography.primary.medium,
		fontSize: 12,
		marginTop: 5
	},
	textButton: {
		alignItems: 'center',
		flexDirection: 'row',
		gap: 8,
		maxWidth: '100%',
		minHeight: 40
	},
	textButtonLabel: {
		flexShrink: 1,
		fontFamily: typography.primary.semiBold,
		fontSize: 14
	}
});
