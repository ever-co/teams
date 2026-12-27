import React from 'react';
import { observable, runInAction } from 'mobx';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import DescriptionBlock from './index';

// The task store as the app holds it: observable by reference, so the block follows the task the page loads after mounting
const first = { id: 'task-1', description: '<p>Bring the green paint</p>' };
const second = { id: 'task-2', description: '<p>Hang the lamp</p>' };
const mockTaskStore = observable({ detailedTask: first }, {}, { deep: false });
const mockUpdateDescription = jest.fn().mockResolvedValue(undefined);
let mockEditor: { initialHtml: string; onHtmlChange: (event: { html: string }) => void; onTextChange: () => void };

// The editor as the block uses it: it reads initialHtml when it mounts, and reports what is typed
jest.mock('react-native-cn-quill', () => {
	const { useImperativeHandle, useState } = jest.requireActual('react');
	const Editor = ({ ref, initialHtml, onHtmlChange, onTextChange }) => {
		const [html] = useState(initialHtml);
		mockEditor = { initialHtml: html, onHtmlChange, onTextChange };
		useImperativeHandle(ref, () => ({ blur: jest.fn() }));
		return null;
	};
	return { __esModule: true, default: Editor, QuillToolbar: () => null };
});
jest.mock('../../accordion', () => ({
	__esModule: true,
	default: ({ children }: { children: React.ReactNode }) => children
}));
jest.mock('../../../models', () => ({ useStores: () => ({ TaskStore: mockTaskStore }) }));
jest.mock('../../../theme', () => {
	const theme = { colors: {}, dark: false };
	return { useAppTheme: () => theme };
});
jest.mock('../../../services/hooks/features/use-team-tasks', () => ({
	useTeamTasks: () => ({ updateDescription: mockUpdateDescription })
}));
jest.mock('../../../i18n', () => ({ translate: (key: string) => key }));
jest.mock('../../svgs/icons', () => ({ copyIcon: '' }));
jest.mock('react-native-svg', () => ({ SvgXml: () => null }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('react-native-flash-message', () => ({ showMessage: jest.fn() }));
jest.mock('react-native-click-outside', () => ({ useClickOutside: () => ({ current: null }) }));

const loadTask = (task: typeof first) =>
	act(async () => {
		runInAction(() => {
			mockTaskStore.detailedTask = task;
		});
	});
const type = (html: string) =>
	act(async () => {
		mockEditor.onHtmlChange({ html });
		mockEditor.onTextChange();
	});

describe("the task screen's description, when the page loads another task", () => {
	beforeEach(async () => {
		mockTaskStore.detailedTask = first;
		await render(<DescriptionBlock />);
	});

	it('shows and saves the description of that task', async () => {
		await loadTask(second);
		expect(mockEditor.initialHtml).toBe(second.description);

		await type('<p>Hang both lamps</p>');
		await fireEvent.press(screen.getByText('common.save'));
		expect(mockUpdateDescription).toHaveBeenCalledWith('<p>Hang both lamps</p>', second);
	});

	it('does not offer to save on it what was typed for the previous one', async () => {
		await type('<p>Bring the blue paint</p>');
		expect(screen.getByText('common.save')).toBeTruthy();

		await loadTask(second);
		expect(screen.queryByText('common.save')).toBeNull();
	});

	it('does not keep a draft behind Save when the same task comes back with another description', async () => {
		await type('<p>Bring the blue paint</p>');
		expect(screen.getByText('common.save')).toBeTruthy();

		await loadTask({ ...first, description: '<p>Bring the red paint</p>' });
		expect(mockEditor.initialHtml).toBe('<p>Bring the red paint</p>');
		expect(screen.queryByText('common.save')).toBeNull();
	});
});
