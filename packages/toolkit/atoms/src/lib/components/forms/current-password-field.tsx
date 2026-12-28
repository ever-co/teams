import { InputField } from '@ever-teams/toolkit-ui';
import type { CurrentPasswordAsk } from '@hooks/useCurrentPasswordAsk';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

/** The current password of a change of address, for a form whose save the API refused without it. */
export function CurrentPasswordField({ currentPassword }: Readonly<{ currentPassword: CurrentPasswordAsk }>) {
	const { t } = useTranslation();
	const noteId = useId();
	const { fieldRef, problem, type, value } = currentPassword;
	const isInvalid = problem !== null;

	let note = t('PROFILE.current_password_needed');
	if (problem === 'wrong') {
		note = t('PROFILE.current_password_wrong');
	}

	return (
		<div ref={fieldRef} className="flex flex-col gap-2 w-full">
			<InputField
				label={`${t('PASSWORD_UPDATE_FORM.current_password')} :`}
				placeholder={t('PASSWORD_UPDATE_FORM.enter_current_password')}
				name="currentPassword"
				type="password"
				autoComplete="current-password"
				aria-invalid={isInvalid}
				aria-describedby={noteId}
				value={value}
				onChange={(event) => type(event.target.value)}
			/>
			{isInvalid ? (
				<span id={noteId} role="alert" className="text-red-500 text-xs">
					{note}
				</span>
			) : (
				<span id={noteId} className="text-xs text-muted-foreground">
					{note}
				</span>
			)}
			<span className="text-xs text-muted-foreground">{t('PROFILE.current_password_unknown')}</span>
		</div>
	);
}
