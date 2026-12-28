'use client';

import { type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { SETTINGS_ROW_DESCRIPTION, SETTINGS_ROW_LABEL } from '@/core/components/settings/kit/settings-page';
import { type CurrentPasswordAsk } from '@/core/hooks/settings/use-current-password-ask';
import { CurrentPasswordInput } from './current-password-input';
import { ForgotPasswordLink } from './forgot-password-link';

type CurrentPasswordFieldProps = {
	fieldId: string;
	currentPassword: CurrentPasswordAsk;
	/** While the change is being sent: the field keeps the focus but takes no typing. */
	isBusy: boolean;
};

/** The current password of a change of address or password, shown only once Gauzy asked for it. */
export function CurrentPasswordField({ fieldId, currentPassword, isBusy }: Readonly<CurrentPasswordFieldProps>) {
	const t = useTranslations();
	const noteId = `${fieldId}-note`;
	const { inputRef, isAsked, problem, type, value } = currentPassword;
	const isInvalid = problem !== null;

	if (!isAsked) {
		return null;
	}

	let note = t('settings.profile.CURRENT_PASSWORD_NEEDED');
	if (problem === 'wrong') {
		note = t('settings.profile.CURRENT_PASSWORD_WRONG');
	}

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
			<p className={SETTINGS_ROW_DESCRIPTION}>
				{t.rich('settings.profile.CURRENT_PASSWORD_UNKNOWN', {
					link: (words: ReactNode) => <ForgotPasswordLink>{words}</ForgotPasswordLink>
				})}
			</p>
		</div>
	);
}
