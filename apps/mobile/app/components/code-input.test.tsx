import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CodeInput } from './code-input';

jest.mock('expo-clipboard', () => ({
	getStringAsync: jest.fn().mockResolvedValue(''),
	setStringAsync: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../theme', () => ({
	colors: {
		primary: '#000',
		background: '#fff',
		border: '#ccc'
	},
	typography: {
		primary: {
			semiBold: 'semiBold'
		}
	},
	useAppTheme: () => ({
		colors: {
			primary: '#000',
			background: '#fff',
			border: '#ccc'
		}
	})
}));

describe('CodeInput', () => {
	it('normalizes lowercase characters typed via onChangeText to uppercase', async () => {
		const onChange = jest.fn();
		await render(<CodeInput editable onChange={onChange} length={4} />);
		const inputs = screen.getAllByDisplayValue('');

		await fireEvent.changeText(inputs[0], 'a');
		await fireEvent.changeText(inputs[1], 'b');
		await fireEvent.changeText(inputs[2], '1');
		await fireEvent.changeText(inputs[3], 'z');

		expect(onChange).toHaveBeenLastCalledWith('AB1Z');
	});

	it('keeps uppercase characters and handles clearing a cell', async () => {
		const onChange = jest.fn();
		await render(<CodeInput editable onChange={onChange} length={2} />);
		const inputs = screen.getAllByDisplayValue('');

		await fireEvent.changeText(inputs[0], 'X');
		await fireEvent.changeText(inputs[1], 'Y');
		expect(onChange).toHaveBeenLastCalledWith('XY');

		await fireEvent.changeText(inputs[1], '');
		expect(onChange).toHaveBeenLastCalledWith('X');
	});
});
