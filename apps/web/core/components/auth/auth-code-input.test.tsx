/** @jest-environment jsdom */
import { fireEvent, render } from '@testing-library/react';
import { AuthCodeInputField } from './auth-code-input';

jest.mock('next-intl', () => ({
	useTranslations: () => (key: string) => key
}));

const WRONG_CODE = 'AB12CD3X';
const RIGHT_CODE = 'AB12CD34';

function renderCodeBoxes() {
	const typed = { code: '' };
	const keep = (code: string) => {
		typed.code = code;
	};
	const { container } = render(<AuthCodeInputField length={8} autoFocus={false} onChange={keep} />);
	const boxes = Array.from(container.querySelectorAll('input'));
	return { boxes, typed };
}

/**
 * A person types one character in the box that has the focus. A browser sends no change event when the character is
 * the one the box already holds, selected: only the key goes down.
 */
function typeCharacter(character: string) {
	const box = document.activeElement as HTMLInputElement;
	const isSameCharacter = box.value === character;
	// Typing over a selected character replaces it: the box reads the new one, whatever its case
	const wasStopped = !fireEvent.keyDown(box, { key: character });
	if (isSameCharacter || wasStopped) {
		return;
	}
	fireEvent.change(box, { target: { value: character } });
}

function typeCodeFromFirstBox(boxes: HTMLInputElement[], code: string) {
	boxes[0].focus();
	for (const character of code) {
		typeCharacter(character);
	}
}

describe('AuthCodeInputField (#5681)', () => {
	it('takes a code typed box after box', () => {
		const { boxes, typed } = renderCodeBoxes();

		typeCodeFromFirstBox(boxes, WRONG_CODE);

		expect(typed.code).toBe(WRONG_CODE);
	});

	it('replaces a refused code with the right one typed again from the first box', () => {
		const { boxes, typed } = renderCodeBoxes();
		typeCodeFromFirstBox(boxes, WRONG_CODE);

		typeCodeFromFirstBox(boxes, RIGHT_CODE);

		expect(boxes.map((box) => box.value).join('')).toBe(RIGHT_CODE);
		expect(typed.code).toBe(RIGHT_CODE);
	});

	it('replaces a code pasted in lowercase with the right one typed in lowercase', () => {
		const { boxes, typed } = renderCodeBoxes();
		fireEvent.paste(boxes[0], { clipboardData: { getData: () => WRONG_CODE.toLowerCase() } });
		expect(boxes.map((box) => box.value).join('')).toBe(WRONG_CODE);

		typeCodeFromFirstBox(boxes, RIGHT_CODE.toLowerCase());

		expect(typed.code).toBe(RIGHT_CODE);
	});

	it('normalizes a pasted lowercase code to uppercase', () => {
		const { boxes, typed } = renderCodeBoxes();
		fireEvent.paste(boxes[0], { clipboardData: { getData: () => RIGHT_CODE.toLowerCase() } });

		expect(boxes.map((box) => box.value).join('')).toBe(RIGHT_CODE);
		expect(typed.code).toBe(RIGHT_CODE);
	});

	it('normalizes an autocompleted lowercase code to uppercase', () => {
		const typed = { code: '' };
		const { container } = render(
			<AuthCodeInputField
				length={8}
				autoFocus={false}
				autoComplete={RIGHT_CODE.toLowerCase()}
				onChange={(code) => {
					typed.code = code;
				}}
			/>
		);
		const boxes = Array.from(container.querySelectorAll('input'));

		expect(boxes.map((box) => box.value).join('')).toBe(RIGHT_CODE);
		expect(typed.code).toBe(RIGHT_CODE);
	});

	it('normalizes a multi-character change input in lowercase to uppercase', () => {
		const { boxes, typed } = renderCodeBoxes();
		fireEvent.change(boxes[0], { target: { value: 'ab' } });

		expect(boxes[0].value).toBe('A');
		expect(typed.code).toBe('A');
	});

	it('normalizes a lowercase defaultValue to uppercase, in the boxes and in the code sent to the parent', () => {
		const onChange = jest.fn();
		const { container } = render(
			<AuthCodeInputField
				length={8}
				autoFocus={false}
				defaultValue={RIGHT_CODE.toLowerCase()}
				onChange={onChange}
			/>
		);
		const boxes = Array.from(container.querySelectorAll('input'));

		expect(boxes.map((box) => box.value).join('')).toBe(RIGHT_CODE);
		expect(onChange).toHaveBeenLastCalledWith(RIGHT_CODE);
	});

	it('does not send a code for a defaultValue that is already uppercase', () => {
		const onChange = jest.fn();
		render(<AuthCodeInputField length={8} autoFocus={false} defaultValue={RIGHT_CODE} onChange={onChange} />);

		expect(onChange).not.toHaveBeenCalled();
	});

	it.each([
		['alphanumeric', '!a!!!!!!'],
		['alphanumeric', 'ab12cd3!'],
		['alpha', 'abcdefg1'],
		['numeric', '1234567a']
	] as const)('ignores a malformed %s defaultValue (%s): empty boxes and no code sent', (allowedCharacters, code) => {
		const onChange = jest.fn();
		const { container } = render(
			<AuthCodeInputField
				length={8}
				allowedCharacters={allowedCharacters}
				autoFocus={false}
				defaultValue={code}
				onChange={onChange}
			/>
		);
		const boxes = Array.from(container.querySelectorAll('input'));

		expect(boxes.map((box) => box.value).join('')).toBe('');
		expect(onChange).not.toHaveBeenCalled();
	});

	it.each(['numeric', 'alphanumeric'] as const)(
		'shows a numeric-only defaultValue as it is in %s boxes, with nothing to send',
		(allowedCharacters) => {
			const onChange = jest.fn();
			const { container } = render(
				<AuthCodeInputField
					length={8}
					allowedCharacters={allowedCharacters}
					autoFocus={false}
					defaultValue="12345678"
					onChange={onChange}
				/>
			);
			const boxes = Array.from(container.querySelectorAll('input'));

			expect(boxes.map((box) => box.value).join('')).toBe('12345678');
			expect(onChange).not.toHaveBeenCalled();
		}
	);

	it('keeps the first character of a multi-character change only when the box accepts it', () => {
		const onChange = jest.fn();
		const { container } = render(
			<AuthCodeInputField length={8} allowedCharacters="numeric" autoFocus={false} onChange={onChange} />
		);
		const boxes = Array.from(container.querySelectorAll('input'));

		fireEvent.change(boxes[0], { target: { value: 'a1' } });
		expect(boxes[0].value).toBe('');
		expect(onChange).toHaveBeenLastCalledWith('');

		fireEvent.change(boxes[0], { target: { value: '12' } });
		expect(boxes[0].value).toBe('1');
		expect(onChange).toHaveBeenLastCalledWith('1');
	});

	it('keeps an empty paste empty and still reports the empty code', () => {
		const onChange = jest.fn();
		const { container } = render(<AuthCodeInputField length={8} autoFocus={false} onChange={onChange} />);
		const boxes = Array.from(container.querySelectorAll('input'));
		fireEvent.paste(boxes[0], { clipboardData: { getData: () => '' } });

		expect(boxes.map((box) => box.value).join('')).toBe('');
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith('');
	});

	it('leaves the boxes and the parent alone for an empty autoComplete', () => {
		const onChange = jest.fn();
		const { container } = render(
			<AuthCodeInputField length={8} autoFocus={false} autoComplete="" onChange={onChange} />
		);
		const boxes = Array.from(container.querySelectorAll('input'));

		expect(boxes.map((box) => box.value).join('')).toBe('');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('moves on from a box whose character is typed again, and leaves the next box as it is', () => {
		const { boxes } = renderCodeBoxes();
		typeCodeFromFirstBox(boxes, WRONG_CODE);
		boxes[0].focus();

		typeCharacter('A');

		expect(document.activeElement).toBe(boxes[1]);
		expect(boxes[1].value).toBe('B');
	});

	it('keeps Backspace as it was: it empties the box, then steps back', () => {
		const { boxes, typed } = renderCodeBoxes();
		typeCodeFromFirstBox(boxes, WRONG_CODE);
		boxes[7].focus();

		fireEvent.keyDown(boxes[7], { key: 'Backspace' });
		expect(typed.code).toBe(WRONG_CODE.slice(0, 7));

		fireEvent.keyDown(boxes[7], { key: 'Backspace' });
		expect(document.activeElement).toBe(boxes[6]);
		expect(typed.code).toBe(WRONG_CODE.slice(0, 6));
	});

	it('leaves a shortcut on the same letter to the browser', () => {
		const { boxes } = renderCodeBoxes();
		typeCodeFromFirstBox(boxes, WRONG_CODE);
		boxes[0].focus();

		const wasLeftAlone = fireEvent.keyDown(boxes[0], { key: 'a', ctrlKey: true });

		expect(wasLeftAlone).toBe(true);
		expect(document.activeElement).toBe(boxes[0]);
	});
});
