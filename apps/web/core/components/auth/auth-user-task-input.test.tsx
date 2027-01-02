/** @jest-environment jsdom */
import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import { Provider, createStore, useAtomValue } from 'jotai';

import { activeTeamTaskState, timerStatusState } from '@/core/stores';
import type { TTask } from '@/core/types/schemas/task/task.schema';
import { AuthUserTaskInput } from './auth-user-task-input';

const restoredTask = { id: 'restored', title: 'Restored task' } as TTask;

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/core/hooks/tasks/use-active-team-task', () => ({
	useActiveTeamTask: () => ({ activeTask: restoredTask, isLoading: false })
}));
jest.mock('@/core/hooks/timer/use-timer-task-start', () => ({
	useTimerTaskStart: () => ({ startOn: jest.fn(), request: null })
}));
jest.mock('@/core/components/timer/timer-recent-work', () => ({ TimerRecentWork: () => null }));
jest.mock('@/core/components/timer/timer-task-start', () => ({ TimerTaskStartLayer: () => null }));
jest.mock('@/core/components/common/skeleton/auth-user-task-input-skeleton', () => ({
	AuthUserTaskInputSkeleton: () => <div data-testid="skeleton" />
}));
jest.mock('../tasks/task-input', () => ({
	TaskInput: ({ task }: { task: TTask | null }) => <div data-testid="field">{task?.title ?? 'no task'}</div>
}));
jest.mock('../tasks/task-estimate', () => ({
	TaskEstimate: ({
		_task,
		useActiveTeamTaskByDefault = true
	}: {
		_task: TTask | null;
		useActiveTeamTaskByDefault?: boolean;
	}) => {
		const activeTeamTask = useAtomValue(activeTeamTaskState);
		let task = _task;
		if (useActiveTeamTaskByDefault) {
			task = _task || activeTeamTask;
		}
		return <div data-testid="estimate">{task?.id ?? 'no task'}</div>;
	}
}));
// The real picker keeps the labels it was first given when it is handed none
jest.mock('../tasks/task-labels', () => ({
	TaskLabels: ({ task }: { task: TTask | null }) => {
		const [heldTaskId, setHeldTaskId] = useState(task?.id);
		if (task && task.id !== heldTaskId) {
			setHeldTaskId(task.id);
		}
		return <div data-testid="labels">{heldTaskId ?? 'no task'}</div>;
	}
}));
jest.mock('../tasks/task-status', () => ({
	ActiveTaskStatusDropdown: ({ disabled }: { disabled: boolean }) => (
		<div data-testid="status" data-disabled={String(disabled)} />
	),
	ActiveTaskPropertiesDropdown: () => null,
	ActiveTaskSizesDropdown: () => null
}));
jest.mock('@/core/components/pages/task/details-section/blocks/task-secondary-info', () => ({
	ProjectDropDown: () => <div data-testid="project" />
}));

const runWithoutTask = { running: true, lastLog: { taskId: null } };
const runOnTask = { running: true, lastLog: { taskId: restoredTask.id } };
const stopped = { running: false };

function renderCardDuring(timerStatus: object) {
	const store = createStore();
	store.set(timerStatusState, timerStatus as never);
	store.set(activeTeamTaskState, restoredTask);
	render(
		<Provider store={store}>
			<AuthUserTaskInput />
		</Provider>
	);
	return store;
}

describe('the home task card', () => {
	it('shows no task, estimate or chips during a run without a task, whatever the active task names', () => {
		renderCardDuring(runWithoutTask);

		expect(screen.getByTestId('field').textContent).toBe('no task');
		expect(screen.getByTestId('estimate').textContent).toBe('no task');
		expect(screen.getByTestId('labels').textContent).toBe('no task');
		expect(screen.getByTestId('status').dataset.disabled).toBe('true');
		expect(screen.queryByTestId('project')).toBeNull();
	});

	it('drops the labels of the task shown when a run without a task begins elsewhere, and shows them again after', () => {
		const store = renderCardDuring(stopped);
		expect(screen.getByTestId('labels').textContent).toBe(restoredTask.id);

		act(() => store.set(timerStatusState, runWithoutTask as never));
		expect(screen.getByTestId('labels').textContent).toBe('no task');

		act(() => store.set(timerStatusState, stopped as never));
		expect(screen.getByTestId('labels').textContent).toBe(restoredTask.id);
	});

	it.each([
		['a run on a task', runOnTask],
		['a stopped timer', stopped]
	])('shows the active task, its estimate and its chips during %s', (_case, timerStatus) => {
		renderCardDuring(timerStatus);

		expect(screen.getByTestId('field').textContent).toBe(restoredTask.title);
		expect(screen.getByTestId('estimate').textContent).toBe(restoredTask.id);
		expect(screen.getByTestId('labels').textContent).toBe(restoredTask.id);
		expect(screen.getByTestId('status').dataset.disabled).toBe('false');
		expect(screen.getByTestId('project')).toBeTruthy();
	});
});
