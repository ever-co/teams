'use client';

import { type RefObject } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/core/components/common/input';
import { Button } from '@/core/components/duplicated-components/_button';
import { Spinner } from '@/core/components/icons';
import { cn } from '@/core/lib/helpers';

type CodeFieldProps = {
	fieldId: string;
	labelClassName?: string;
	/** The id of the sentence that says why the last try failed, when there is one. */
	errorId?: string;
	/** Given where the field takes the focus by itself: the sentence that names the address is then read with it. */
	hintId?: string;
	inputRef?: RefObject<HTMLInputElement | null>;
	/** Where the sign-in code e-mail goes: the account's own address. */
	email: string;
	value: string;
	isCodeSent: boolean;
	isSendingCode: boolean;
	/** While the code typed is being checked: the field keeps the focus but takes no typing, and no code is sent. */
	isBusy?: boolean;
	onChange: (value: string) => void;
	onSendCode: () => void;
};

function describedByOf(hintId: string | undefined, errorId: string | undefined): string | undefined {
	const ids = [hintId, errorId].filter(Boolean);
	if (ids.length === 0) {
		return undefined;
	}
	return ids.join(' ');
}

/** The code of the sign-in code e-mail, typed to prove who is there, with the button that sends it. */
export function CodeField({
	fieldId,
	labelClassName = 'text-xs text-muted-foreground',
	errorId,
	hintId,
	inputRef,
	email,
	value,
	isCodeSent,
	isSendingCode,
	isBusy = false,
	onChange,
	onSendCode
}: Readonly<CodeFieldProps>) {
	const t = useTranslations();
	const cannotSend = isSendingCode || isBusy;
	let hint = t('settings.sessions.CODE_HINT', { email });
	let sendLabel = t('settings.sessions.SEND_CODE');
	if (isCodeSent) {
		hint = t('settings.sessions.CODE_SENT', { email });
		sendLabel = t('settings.sessions.SEND_CODE_AGAIN');
	}
	return (
		<div className="flex flex-col gap-1.5">
			<p id={hintId} className="text-xs text-pretty text-muted-foreground">
				{hint}
			</p>
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={cannotSend}
				onClick={onSendCode}
				className="self-start"
			>
				{isSendingCode && <Spinner className="size-3.5 animate-spin" />}
				{sendLabel}
			</Button>
			<label htmlFor={fieldId} className={cn('mt-1', labelClassName)}>
				{t('settings.sessions.CODE_LABEL')}
			</label>
			<Input
				ref={inputRef}
				id={fieldId}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				autoComplete="one-time-code"
				spellCheck={false}
				readOnly={isBusy}
				aria-invalid={Boolean(errorId)}
				aria-describedby={describedByOf(hintId, errorId)}
				className="h-8"
			/>
		</div>
	);
}
