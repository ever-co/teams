import { cn, InputField } from '@ever-teams/toolkit-ui';
import type { CurrentPasswordAsk } from '@hooks/useCurrentPasswordAsk';
import { LoaderCircle } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AUTH_LINK_BUTTON } from './auth-link';

const ACTION = cn(AUTH_LINK_BUTTON, 'disabled:pointer-events-none disabled:opacity-50');

type CurrentPasswordProps = Readonly<{
	currentPassword: CurrentPasswordAsk;
	/** The proof on screen was sent with the change: it stays until the answer, which is about it, comes. */
	isSaving: boolean;
}>;

function passwordNoteOf({ problem }: CurrentPasswordAsk) {
	if (problem === 'wrong') {
		return 'PROFILE.current_password_wrong';
	}
	return 'PROFILE.current_password_needed';
}

function emailCodeNoteOf({ problem, emailCode }: CurrentPasswordAsk) {
	if (emailCode.problem === 'tooMany') {
		return 'PROFILE.email_code_too_many';
	}
	if (emailCode.problem === 'notSent') {
		return 'PROFILE.email_code_not_sent';
	}
	if (problem === 'wrong') {
		return 'PROFILE.email_code_wrong';
	}
	if (emailCode.isSent) {
		return 'PROFILE.email_code_sent';
	}
	return 'PROFILE.email_code_needed';
}

/** Sends the code to the address the account has now, and leads from the password to the code and back. */
function EmailCodeActions({ currentPassword, isSaving }: CurrentPasswordProps) {
	const { t } = useTranslation();
	const { emailCode, hasChoice, sendEmailCode, switchWay, usesEmailCode } = currentPassword;
	const isDisabled = isSaving || emailCode.isSending;

	let sendLabel = t('PROFILE.email_code_send');
	if (emailCode.isSent) {
		sendLabel = t('PROFILE.email_code_send_again');
	}
	let switchLabel = t('PROFILE.email_code_use');
	if (usesEmailCode) {
		switchLabel = t('PROFILE.email_code_use_password');
	}

	return (
		<div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
			{usesEmailCode && (
				<button type="button" className={ACTION} disabled={isDisabled} onClick={() => void sendEmailCode()}>
					<span className="flex items-center gap-2">
						{sendLabel}
						{emailCode.isSending && (
							<span className="animate-spin">
								<LoaderCircle size={16} />
							</span>
						)}
					</span>
				</button>
			)}
			{hasChoice && (
				<button type="button" className={ACTION} disabled={isDisabled} onClick={switchWay}>
					{switchLabel}
				</button>
			)}
		</div>
	);
}

/**
 * The current password of a change of address, for a form whose save the API refused without it, or the code e-mailed to
 * the current address where the API takes it in place of the password.
 */
export function CurrentPasswordField({ currentPassword, isSaving }: CurrentPasswordProps) {
	const { t } = useTranslation();
	const noteId = useId();
	const { emailCode, fieldRef, hasChoice, problem, type, usesEmailCode, value } = currentPassword;
	const isInvalid = problem !== null;
	const hasFailed = isInvalid || emailCode.problem !== null;
	const isPasswordTheOnlyWay = !usesEmailCode && !hasChoice;

	let label = t('PASSWORD_UPDATE_FORM.current_password');
	let placeholder = t('PASSWORD_UPDATE_FORM.enter_current_password');
	let note = t(passwordNoteOf(currentPassword));
	let input = { name: 'currentPassword', type: 'password', autoComplete: 'current-password' };
	if (usesEmailCode) {
		label = t('PROFILE.email_code');
		placeholder = t('PROFILE.enter_email_code');
		note = t(emailCodeNoteOf(currentPassword), { email: emailCode.address });
		input = { name: 'currentEmailCode', type: 'text', autoComplete: 'one-time-code' };
	}

	return (
		<div ref={fieldRef} className="flex flex-col gap-2 w-full">
			<InputField
				label={`${label} :`}
				placeholder={placeholder}
				aria-invalid={isInvalid}
				aria-describedby={noteId}
				value={value}
				onChange={(event) => type(event.target.value)}
				{...input}
			/>
			{hasFailed ? (
				<span id={noteId} role="alert" className="text-red-500 text-xs">
					{note}
				</span>
			) : (
				<span id={noteId} className="text-xs text-muted-foreground">
					{note}
				</span>
			)}
			{isPasswordTheOnlyWay ? (
				<span className="text-xs text-muted-foreground">{t('PROFILE.current_password_unknown')}</span>
			) : (
				<EmailCodeActions currentPassword={currentPassword} isSaving={isSaving} />
			)}
		</div>
	);
}
