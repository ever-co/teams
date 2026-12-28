import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { currentPasswordProblemOf, otherProblemOf } from '../../account/current-password';
import type { ApiAnswer, CurrentPasswordProblem } from '../../account/current-password';

/**
 * The current password a form asks for only once the API refused its change without it. Where the deployment does not
 * ask for it, or with an older API, the field never shows. `forget` empties and hides it.
 */
export function useCurrentPasswordAsk() {
	const inputRef = useRef<TextInput>(null);
	const [value, setValue] = useState('');
	const [problem, setProblem] = useState<CurrentPasswordProblem | null>(null);
	/** How many times the form asked: each one puts the focus in the field. */
	const [askCount, setAskCount] = useState(0);
	const isAsked = askCount > 0;

	useEffect(() => {
		if (askCount > 0) {
			inputRef.current?.focus();
		}
	}, [askCount]);

	const ask = (reason: CurrentPasswordProblem | null) => {
		setProblem(reason);
		setAskCount((count) => count + 1);
	};

	/** Asks for the password, or says why the request sent with it failed. Answers whether the form has to stay. */
	const askAfter = (answer: ApiAnswer): boolean => {
		const refused = currentPasswordProblemOf(answer);
		if (refused === 'missing') {
			ask(null);
			return true;
		}
		if (refused) {
			ask(refused);
			return true;
		}
		const other = otherProblemOf(answer);
		const failedWithPassword = isAsked && other !== null;
		if (failedWithPassword) {
			setProblem(other);
		}
		return failedWithPassword;
	};

	/** Asks again when the field is shown and empty. Answers whether the form has to wait for it. */
	const askIfEmpty = (): boolean => {
		const isEmpty = value.length === 0;
		const mustWait = isAsked && isEmpty;
		if (mustWait) {
			ask('missing');
		}
		return mustWait;
	};

	const type = (typed: string) => {
		setValue(typed);
		setProblem(null);
	};

	const forget = () => {
		setValue('');
		setProblem(null);
		setAskCount(0);
	};

	return { inputRef, isAsked, value, problem, type, askAfter, askIfEmpty, forget };
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
