'use client';

import { type RefObject } from 'react';
import { Input } from '@/core/components/common/input';

type CurrentPasswordInputProps = {
	fieldId: string;
	label: string;
	labelClassName?: string;
	inputRef?: RefObject<HTMLInputElement | null>;
	/** The id of the sentence under the field, when there is one. */
	describedBy?: string;
	isInvalid: boolean;
	readOnly?: boolean;
	value: string;
	onChange: (value: string) => void;
};

/** The password the account has now, typed to prove who is there. */
export function CurrentPasswordInput({
	fieldId,
	label,
	labelClassName = 'text-xs text-muted-foreground',
	inputRef,
	describedBy,
	isInvalid,
	readOnly,
	value,
	onChange
}: Readonly<CurrentPasswordInputProps>) {
	return (
		<div className="flex flex-col gap-1.5">
			<label htmlFor={fieldId} className={labelClassName}>
				{label}
			</label>
			<Input
				ref={inputRef}
				id={fieldId}
				type="password"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				autoComplete="current-password"
				readOnly={readOnly}
				aria-invalid={isInvalid}
				aria-describedby={describedBy}
				className="h-8"
			/>
		</div>
	);
}
