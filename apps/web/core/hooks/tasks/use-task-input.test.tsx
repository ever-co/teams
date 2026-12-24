/** @jest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { ReactNode } from 'react';

import { activeTeamTaskState, memberActiveTaskIdState, timerStatusState } from '@/core/stores';
import type { TTask } from '@/core/types/schemas/task/task.schema';
import { taskOfInput, useTaskInput } from './use-task-input';

const restoredTask = { id: 'restored', title: 'Restored task' } as TTask;
const explicitTask = { id: 'explicit', title: 'Explicit task' } as TTask;
const teamTasks = [restoredTask, explicitTask];

jest.mock('../common', () => ({
	useModal: () => ({ isOpen: false, openModal: jest.fn(), closeModal: jest.fn() }),
	useSyncRef: <T,>(value: T) => ({ current: value })
}));
jest.mock('../organizations', () => ({
	useTeamTasksQuery: () => ({ tasks: teamTasks, tasksFetching: false, tasksComplete: true }),
	useSetActiveTask: () => ({ setActiveTask: jest.fn() }),
	useCreateTask: () => ({ createTask: jest.fn(), createLoading: false }),
	useUpdateTask: () => ({ updateTask: jest.fn(), updateLoading: false })
}));
jest.mock('../auth', () => ({ useAuthenticateUser: () => ({ user: null }) }));
jest.mock('../auth/use-email-verification-status', () => ({ useIsEmailVerificationSatisfied: () => true }));
jest.mock('./use-task-statuses-query', () => ({ useTaskStatusesQuery: () => ({ taskStatuses: [] }) }));

const runWithoutTask = { running: true, lastLog: { taskId: null } };
const runOnTask = { running: true, lastLog: { taskId: restoredTask.id } };
const stopped = { running: false };

function inputTaskOf(timerStatus: object, options?: Parameters<typeof useTaskInput>[0]) {
	const store = createStore();
	store.set(timerStatusState, timerStatus as never);
	store.set(memberActiveTaskIdState, restoredTask.id);
	store.set(activeTeamTaskState, restoredTask);
	const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
	return renderHook(() => useTaskInput(options), { wrapper }).result.current.inputTask;
}

describe('useTaskInput, the task the field shows', () => {
	it('shows no task during a run without a task, whatever the member record and the active task name', () => {
		expect(inputTaskOf(runWithoutTask)).toBeNull();
	});

	it.each([
		['a run on a task', runOnTask],
		['a stopped timer', stopped]
	])('keeps showing the member task during %s', (_case, timerStatus) => {
		expect(inputTaskOf(timerStatus)).toBe(restoredTask);
	});

	it('shows the task the caller passes during a run without a task', () => {
		expect(inputTaskOf(runWithoutTask, { task: explicitTask })).toBe(explicitTask);
	});

	it('keeps the task of an edit field during a run without a task', () => {
		expect(inputTaskOf(runWithoutTask, { task: explicitTask, initEditMode: true })).toBe(explicitTask);
	});
});

describe('taskOfInput', () => {
	const sources = { task: explicitTask, activeTeamTask: restoredTask, memberActiveTask: restoredTask };

	it.each([
		[
			'an edit field keeps the task it edits',
			{ initEditMode: true, runsWithoutTask: false, expected: explicitTask }
		],
		[
			'an edit field keeps it during a run without a task',
			{ initEditMode: true, runsWithoutTask: true, expected: explicitTask }
		],
		[
			'the member task wins over the task passed',
			{ initEditMode: false, runsWithoutTask: false, expected: restoredTask }
		],
		[
			'only the task passed stands during a run without a task',
			{ initEditMode: false, runsWithoutTask: true, expected: explicitTask }
		]
	])('%s', (_case, { initEditMode, runsWithoutTask, expected }) => {
		expect(taskOfInput({ ...sources, initEditMode, runsWithoutTask })).toBe(expected);
	});

	it('shows no task during a run without a task when none is passed', () => {
		const withoutTaskPassed = { ...sources, task: null, initEditMode: false, runsWithoutTask: true };

		expect(taskOfInput(withoutTaskPassed)).toBeNull();
	});

	it('falls back from the member task to the task passed, then to the active task', () => {
		const noMemberTask = { ...sources, memberActiveTask: null, initEditMode: false, runsWithoutTask: false };
		const nothingElse = { ...noMemberTask, task: null };

		expect(taskOfInput(noMemberTask)).toBe(explicitTask);
		expect(taskOfInput(nothingElse)).toBe(restoredTask);
	});
});
