'use client';

import { type DottedLanguageObjectStringPaths, useTranslations } from 'next-intl';
import { SETTINGS_ROW_LABEL } from '@/core/components/settings/kit/settings-page';
import { type CurrentPasswordAsk } from '@/core/hooks/settings/use-current-password-ask';
import { useSignInCode } from '@/core/hooks/settings/use-sign-in-code';
import { errorReasonKeyOf } from '@/core/lib/utils/error-feedback';
import { CodeField } from './code-field';
import { ProofSwitch } from './proof-switch';

type Translate = ReturnType<typeof useTranslations>;

type CurrentEmailCodeFieldProps = {
	fieldId: string;
	currentPassword: CurrentPasswordAsk;
	isBusy: boolean;
};

/** Why the change waits for a code, or why none went out; `null` while nothing went wrong. */
function errorOf({ problem, sendFailure }: CurrentPasswordAsk, t: Translate): string | null {
	if (sendFailure) {
		const reasonKey = errorReasonKeyOf(sendFailure.reason) as DottedLanguageObjectStringPaths;
		const reason = t(reasonKey);
		return t('settings.sessions.CODE_NOT_SENT', { reason });
	}
	if (problem === 'wrong') {
		return t('settings.profile.CURRENT_EMAIL_CODE_WRONG');
	}
	if (problem === 'missing') {
		return t('settings.profile.CURRENT_EMAIL_CODE_NEEDED');
	}
	return null;
}

/** The code e-mailed to the address the account has now, which confirms a change instead of the current password. */
export function CurrentEmailCodeField({ fieldId, currentPassword, isBusy }: Readonly<CurrentEmailCodeFieldProps>) {
	const t = useTranslations();
	const { email, sendCode } = useSignInCode();
	const { inputRef, code, isCodeSent, isSendingCode, canSwitch } = currentPassword;
	const error = errorOf(currentPassword, t);
	const errorId = `${fieldId}-error`;
	let fieldErrorId: string | undefined;
	if (error) {
		fieldErrorId = errorId;
	}

	return (
		<div className="flex flex-col gap-1.5">
			<CodeField
				inputRef={inputRef}
				fieldId={fieldId}
				labelClassName={SETTINGS_ROW_LABEL}
				hintId={`${fieldId}-hint`}
				errorId={fieldErrorId}
				email={email}
				value={code}
				isCodeSent={isCodeSent}
				isSendingCode={isSendingCode}
				isBusy={isBusy}
				onChange={currentPassword.typeCode}
				onSendCode={() => void currentPassword.sendCode(sendCode)}
			/>
			{error && (
				<p id={errorId} role="alert" className="text-xs text-pretty text-destructive-ink">
					{error}
				</p>
			)}
			{canSwitch && (
				<ProofSwitch
					label={t('settings.sessions.USE_PASSWORD')}
					disabled={isBusy}
					onSwitch={() => currentPassword.switchTo('password')}
				/>
			)}
		</div>
	);
}
