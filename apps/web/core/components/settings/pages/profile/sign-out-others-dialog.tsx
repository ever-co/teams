'use client';

import { type FormEvent, useId, useState } from 'react';
import { toast } from 'sonner';
import { type DottedLanguageObjectStringPaths, useTranslations } from 'next-intl';
import { LogOut, Shield } from '@/core/components/icons';
import { ConfirmDestructiveDialog } from '@/core/components/settings/kit/danger';
import { useCodeSending } from '@/core/hooks/settings/use-code-sending';
import {
	type IUserSessionSignOutOthersInput,
	nextProofAfter,
	type TSessionProof,
	USER_SESSION_REFUSAL
} from '@/core/lib/auth/user-sessions';
import { errorReasonKeyOf, errorStatusOf, gauzyErrorCodeOf } from '@/core/lib/utils/error-feedback';
import { CodeField } from './code-field';
import { CurrentPasswordInput } from './current-password-input';
import { ProofSwitch } from './proof-switch';

type Translate = ReturnType<typeof useTranslations>;

const TOO_MANY_REQUESTS = 429;

type SignOutOthersDialogProps = {
	open: boolean;
	/** How many other sessions are listed. */
	count: number;
	/** Where the sign-in code e-mail goes: the account's own address. */
	email: string;
	onClose: () => void;
	/** Signs the other sessions out with the proof given; answers how many went. */
	onSignOut: (input: IUserSessionSignOutOthersInput) => Promise<number>;
	onSendCode: () => Promise<void>;
};

function reasonOf(failure: unknown, t: Translate): string {
	return t(errorReasonKeyOf(failure) as DottedLanguageObjectStringPaths);
}

function wrongProofOf(proof: TSessionProof, t: Translate): string {
	if (proof === 'password') {
		return t('settings.sessions.WRONG_PASSWORD');
	}
	return t('settings.sessions.WRONG_CODE');
}

/** Why the other sessions are still signed in, in words the person can act on. */
function signOutFailureOf(failure: unknown, proof: TSessionProof, t: Translate): string {
	if (errorStatusOf(failure) === TOO_MANY_REQUESTS) {
		return t('settings.sessions.TOO_MANY_ATTEMPTS');
	}
	const code = gauzyErrorCodeOf(failure);
	if (code === USER_SESSION_REFUSAL.CONFIRMATION_INVALID) {
		return wrongProofOf(proof, t);
	}
	if (code === USER_SESSION_REFUSAL.CURRENT_UNKNOWN) {
		return t('settings.sessions.THIS_SESSION_UNKNOWN');
	}
	if (code === USER_SESSION_REFUSAL.SIGN_OUT_INCOMPLETE) {
		return t('settings.sessions.SIGN_OUT_INCOMPLETE');
	}
	return t('settings.sessions.SIGN_OUT_OTHERS_FAILED', { reason: reasonOf(failure, t) });
}

/** Why the dialog now asks for the other proof: Gauzy refused the kind sent for this account. */
function switchNoticeOf(next: TSessionProof, t: Translate): string {
	if (next === 'code') {
		return t('settings.sessions.NEEDS_CODE');
	}
	return t('settings.sessions.NEEDS_PASSWORD');
}

function otherProofOf(proof: TSessionProof): TSessionProof {
	if (proof === 'password') {
		return 'code';
	}
	return 'password';
}

/**
 * Confirms "Sign out other sessions": the person proves it is them with the account's password, or for an account
 * without one with the code of the sign-in code e-mail. Gauzy tells which of the two the account needs when the other
 * is sent, and the dialog then asks for that one. A wrong proof signs nobody out.
 */
export function SignOutOthersDialog({
	open,
	count,
	email,
	onClose,
	onSignOut,
	onSendCode
}: Readonly<SignOutOthersDialogProps>) {
	const t = useTranslations();
	const fieldId = useId();
	const [proof, setProof] = useState<TSessionProof>('password');
	const [password, setPassword] = useState('');
	const [code, setCode] = useState('');
	/** Why the dialog now asks for the other proof, after Gauzy refused the one sent. */
	const [notice, setNotice] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const { isCodeSent, isSendingCode, send, forget: forgetSending } = useCodeSending();
	const [isPending, setIsPending] = useState(false);
	const [wasOpen, setWasOpen] = useState(open);
	if (open !== wasOpen) {
		setWasOpen(open);
		setProof('password');
		setPassword('');
		setCode('');
		setNotice(null);
		setError(null);
		forgetSending();
	}

	const isPassword = proof === 'password';
	const errorId = `${fieldId}-error`;
	let fieldErrorId: string | undefined;
	if (error) {
		fieldErrorId = errorId;
	}
	const typedCode = code.trim().toUpperCase();
	let hasProof = typedCode.length > 0;
	let input: IUserSessionSignOutOthersInput = { code: typedCode };
	let switchLabel = t('settings.sessions.USE_PASSWORD');
	if (isPassword) {
		hasProof = password.length > 0;
		input = { password };
		switchLabel = t('settings.sessions.USE_CODE');
	}

	const switchTo = (next: TSessionProof, why: string | null) => {
		setProof(next);
		setNotice(why);
		setError(null);
	};

	const sendCode = async () => {
		setError(null);
		try {
			await send(onSendCode);
		} catch (failure) {
			setError(t('settings.sessions.CODE_NOT_SENT', { reason: reasonOf(failure, t) }));
		}
	};

	const confirm = async () => {
		const cannotConfirm = !hasProof || isPending;
		if (cannotConfirm) {
			return;
		}
		setError(null);
		setIsPending(true);
		try {
			const signedOut = await onSignOut(input);
			toast.success(t('settings.sessions.SIGNED_OUT_OTHERS', { count: signedOut }));
			onClose();
		} catch (failure) {
			const next = nextProofAfter(proof, failure);
			if (next === proof) {
				setError(signOutFailureOf(failure, proof, t));
				return;
			}
			switchTo(next, switchNoticeOf(next, t));
		} finally {
			setIsPending(false);
		}
	};

	const submit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		void confirm();
	};

	return (
		<ConfirmDestructiveDialog
			open={open}
			onClose={onClose}
			title={t('settings.sessions.SIGN_OUT_OTHERS_TITLE', { count })}
			consequences={[
				{ key: 'others', icon: <LogOut />, text: t('settings.sessions.CONSEQUENCE_OTHERS') },
				{ key: 'this', icon: <Shield />, text: t('settings.sessions.CONSEQUENCE_THIS') }
			]}
			confirmLabel={t('settings.sessions.SIGN_OUT_OTHERS_CONFIRM', { count })}
			isPending={isPending}
			confirmDisabled={!hasProof}
			onConfirm={() => void confirm()}
		>
			<form onSubmit={submit} className="flex flex-col gap-2">
				{notice && <p className="text-[13px] text-pretty text-foreground">{notice}</p>}
				{isPassword && (
					<CurrentPasswordInput
						fieldId={fieldId}
						label={t('settings.sessions.PASSWORD_LABEL')}
						describedBy={fieldErrorId}
						isInvalid={Boolean(fieldErrorId)}
						value={password}
						onChange={setPassword}
					/>
				)}
				{!isPassword && (
					<CodeField
						fieldId={fieldId}
						errorId={fieldErrorId}
						email={email}
						value={code}
						isCodeSent={isCodeSent}
						isSendingCode={isSendingCode}
						onChange={setCode}
						onSendCode={() => void sendCode()}
					/>
				)}
				{error && (
					<p id={errorId} role="alert" className="text-xs text-pretty text-destructive-ink">
						{error}
					</p>
				)}
				{/* Kept while a sign-out is pending: its refusal names the proof it sent, under that proof's field */}
				<ProofSwitch
					label={switchLabel}
					disabled={isPending}
					onSwitch={() => switchTo(otherProofOf(proof), null)}
				/>
			</form>
		</ConfirmDestructiveDialog>
	);
}
