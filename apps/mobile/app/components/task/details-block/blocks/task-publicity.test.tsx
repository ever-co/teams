import React from 'react';
import { observable, runInAction } from 'mobx';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import TaskPublicity from './task-publicity';

// The task store as the app holds it: observable by reference, so the block follows the task the page loads after mounting
const first = { id: 'task-1', public: false };
const second = { id: 'task-2', public: false };
const mockTaskStore = observable({ detailedTask: first }, {}, { deep: false });
const mockUpdatePublicity = jest.fn();

jest.mock('../../../../models', () => ({ useStores: () => ({ TaskStore: mockTaskStore }) }));
jest.mock('../../../../services/hooks/features/use-team-tasks', () => ({
	useTeamTasks: () => ({ updatePublicity: mockUpdatePublicity })
}));
jest.mock('../../../../i18n', () => ({ translate: (key: string) => key }));
jest.mock('../../../../theme', () => ({ useAppTheme: () => ({ dark: false, colors: { primary: '#282048' } }) }));
jest.mock('../../../svgs/icons', () => ({}));
jest.mock('react-native-svg', () => ({ SvgXml: () => null }));
jest.mock('react-native-gesture-handler', () => ({
	TouchableOpacity: jest.requireActual('react-native').TouchableOpacity
}));

const loadTask = (task: typeof first) =>
	act(async () => {
		runInAction(() => {
			mockTaskStore.detailedTask = task;
		});
	});

describe("a task's publicity", () => {
	beforeEach(async () => {
		mockUpdatePublicity.mockClear();
		mockTaskStore.detailedTask = first;
		await render(<TaskPublicity />);
	});

	it('is saved on the task the page loads after mounting, never on the first one', async () => {
		await loadTask(second);
		await fireEvent.press(screen.getByText('taskDetailsScreen.makePublic'));
		await act(async () => {
			jest.advanceTimersByTime(500);
		});

		expect(mockUpdatePublicity).toHaveBeenCalledWith(true, second, true);
	});

	it('does not carry a change made on one task over to the next', async () => {
		await fireEvent.press(screen.getByText('taskDetailsScreen.makePublic'));
		expect(screen.getByText('taskDetailsScreen.taskPublic')).toBeTruthy();

		await loadTask(second);

		expect(screen.getByText('taskDetailsScreen.taskPrivate')).toBeTruthy();
	});
});
