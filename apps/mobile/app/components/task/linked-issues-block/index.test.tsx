import React from 'react';
import { observable, runInAction } from 'mobx';
import { act, render, screen } from '@testing-library/react-native';
import ChildIssues from './blocks/child-issues';
import RelatedIssues from './blocks/related-issues';

// The task store as the app holds it: observable by reference, so the blocks follow the task the page loads after mounting
const taskOf = (id: string) => ({
	id,
	organizationId: 'organization-1',
	children: [{ id: `child-of-${id}` }],
	linkedIssues: [{ id: `link-of-${id}`, taskFrom: { id: `related-to-${id}` } }]
});
const mockTaskStore = observable({ detailedTask: taskOf('task-1') }, {}, { deep: false });
const mockUpdateTask = jest.fn().mockResolvedValue(undefined);
const mockCreateTaskLinkedIssue = jest.fn().mockResolvedValue(undefined);
let mockPickIssue: (task: { id: string }) => Promise<void>;

jest.mock('../../../models', () => ({ useStores: () => ({ TaskStore: mockTaskStore }) }));
jest.mock('../../accordion', () => {
	const { createElement, Fragment } = jest.requireActual('react');
	return {
		__esModule: true,
		default: ({ children, headerElement }: Record<string, React.ReactNode>) =>
			createElement(Fragment, null, headerElement, children)
	};
});
jest.mock('../../../services/hooks/features/use-team-tasks', () => {
	const teamTasks = [];
	return { useTeamTasks: () => ({ teamTasks, updateTask: mockUpdateTask }) };
});
jest.mock('../../../services/hooks/features/use-task-linked-issue', () => ({
	useTaskLinkedIssues: () => ({ createTaskLinkedIssue: mockCreateTaskLinkedIssue, loading: false })
}));
jest.mock('./components/task-linked-issue', () => {
	const { createElement, useState } = jest.requireActual('react');
	const { Text } = jest.requireActual('react-native');
	// As the row does: it reads the relation of its link once, when it mounts
	const Row = ({ task, issue }) => {
		const [relation] = useState(issue?.action);
		return createElement(Text, null, relation ? `${task.id}:${relation}` : task.id);
	};
	return { __esModule: true, default: Row };
});
jest.mock('./components/create-linked-issue-modal', () => ({
	__esModule: true,
	default: ({ onTaskPress }) => {
		mockPickIssue = onTaskPress;
		return null;
	}
}));
jest.mock('../../../../src/components/icons', () => ({ MoreHorizontal: () => null, Plus: () => null }));
jest.mock('../../../i18n', () => ({ translate: (key: string) => key }));

const loadSecondTask = () =>
	act(async () => {
		runInAction(() => {
			mockTaskStore.detailedTask = taskOf('task-2');
		});
	});

describe("a task's linked issues", () => {
	beforeEach(() => {
		mockTaskStore.detailedTask = taskOf('task-1');
	});

	it('lists and adds the child issues of the task the page loads after mounting', async () => {
		await render(<ChildIssues />);
		expect(screen.getByText('child-of-task-1')).toBeTruthy();

		await loadSecondTask();
		expect(screen.getByText('child-of-task-2')).toBeTruthy();

		await act(() => mockPickIssue({ id: 'task-3' }));
		expect(mockUpdateTask).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'task-3', parentId: 'task-2' }),
			'task-3'
		);
	});

	it('lists and adds the related issues of the task the page loads after mounting', async () => {
		await render(<RelatedIssues />);
		expect(screen.getByText('related-to-task-1')).toBeTruthy();

		await loadSecondTask();
		expect(screen.getByText('related-to-task-2')).toBeTruthy();

		await act(() => mockPickIssue({ id: 'task-3' }));
		expect(mockCreateTaskLinkedIssue).toHaveBeenCalledWith(
			expect.objectContaining({ taskFromId: 'task-3', taskToId: 'task-2' })
		);
	});

	it('shows the relation of its own link when two tasks link to the same one', async () => {
		const linkedBy = (id: string, action: string) => ({
			...taskOf(id),
			linkedIssues: [{ id: `link-of-${id}`, action, taskFrom: { id: 'shared' } }]
		});
		mockTaskStore.detailedTask = linkedBy('task-1', 'blocks');
		await render(<RelatedIssues />);
		expect(screen.getByText('shared:blocks')).toBeTruthy();

		await act(async () => {
			runInAction(() => {
				mockTaskStore.detailedTask = linkedBy('task-2', 'clones');
			});
		});
		expect(screen.getByText('shared:clones')).toBeTruthy();
	});
});
