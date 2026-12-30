'use client';

import { Button } from '@/core/components/duplicated-components/_button';

type ProofSwitchProps = {
	/** Names the other proof: "Use your password instead". */
	label: string;
	disabled: boolean;
	onSwitch: () => void;
};

/** The quiet button under a proof's field that asks for the other proof. */
export function ProofSwitch({ label, disabled, onSwitch }: Readonly<ProofSwitchProps>) {
	return (
		<Button
			type="button"
			variant="link"
			size="sm"
			disabled={disabled}
			onClick={onSwitch}
			className="h-auto self-start px-0 text-xs"
		>
			{label}
		</Button>
	);
}
