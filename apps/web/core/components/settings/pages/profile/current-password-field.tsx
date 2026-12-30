'use client';

import { type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { SETTINGS_ROW_DESCRIPTION, SETTINGS_ROW_LABEL } from '@/core/components/settings/kit/settings-page';
import { type CurrentPasswordAsk } from '@/core/hooks/settings/use-current-password-ask';
import { CurrentEmailCodeField } from './current-email-code-field';
import { CurrentPasswordInput } from './current-password-input';
import { ForgotPasswordLink } from './forgot-password-link';
import { ProofSwitch } from './proof-switch';

type Translate = ReturnType<typeof useTranslations>;

type CurrentPasswordFieldProps = {
	fieldId: string;
	currentPassword: CurrentPasswordAsk;
	/** While the change is being sent: the field keeps the focus but takes no typing. */
	isBusy: boolean;
};

function noteOf({ problem, canSwitch }: CurrentPasswordAsk, t: Translate): string {
	if (problem === 'wrong') {
		return t('settings.profile.CURRENT_PASSWORD_WRONG');
	}
	if (canSwitch) {
		return t('settings.profile.CURRENT_PASSWORD_OR_CODE_NEEDED');
	}
	return t('settings.profile.CURRENT_PASSWORD_NEEDED');
}

/**
 * The proof of a change of address or password, shown only once Gauzy asked for it: the current password, or the code
 * e-mailed to the account's current address where the API takes one.
 */
export function CurrentPasswordField({ fieldId, currentPassword, isBusy }: Readonly<CurrentPasswordFieldProps>) {
	const t = useTranslations();
	const noteId = `${fieldId}-note`;
	const { inputRef, isAsked, proof, problem, canSwitch, type, value } = currentPassword;
	const isInvalid = problem !== null;

	if (!isAsked) {
		return null;
	}
	if (proof === 'code') {
		return <CurrentEmailCodeField fieldId={fieldId} currentPassword={currentPassword} isBusy={isBusy} />;
	}

	const note = noteOf(currentPassword, t);

	return (
		<div className="flex flex-col gap-1.5">
			<CurrentPasswordInput
				inputRef={inputRef}
				fieldId={fieldId}
				label={t('settings.profile.CURRENT_PASSWORD')}
				labelClassName={SETTINGS_ROW_LABEL}
				describedBy={noteId}
				isInvalid={isInvalid}
				readOnly={isBusy}
				value={value}
				onChange={type}
			/>
			{isInvalid && (
				<p id={noteId} role="alert" className="text-xs text-pretty text-destructive-ink">
					{note}
				</p>
			)}
			{!isInvalid && (
				<p id={noteId} className={SETTINGS_ROW_DESCRIPTION}>
					{note}
				</p>
			)}
			{canSwitch && (
				<ProofSwitch
					label={t('settings.sessions.USE_CODE')}
					disabled={isBusy}
					onSwitch={() => currentPassword.switchTo('code')}
				/>
			)}
			<p className={SETTINGS_ROW_DESCRIPTION}>
				{t.rich('settings.profile.CURRENT_PASSWORD_UNKNOWN', {
					link: (words: ReactNode) => <ForgotPasswordLink>{words}</ForgotPasswordLink>
				})}
			</p>
		</div>
	);
}
