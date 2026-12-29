import React from 'react';
import { observable, runInAction } from 'mobx';
import { act, render, screen } from '@testing-library/react-native';
import TimeBlock from './index';

// The task store as the app holds it: observable by reference, so the block follows the task the page loads after mounting
const mockTaskStore = observable({ detailedTask: { id: 'task-1', members: [] } }, {}, { deep: false });

jest.mock('../../../models', () => ({ useStores: () => ({ TaskStore: mockTaskStore }) }));
jest.mock('../../accordion', () => ({
	__esModule: true,
	default: ({ children }: { children: React.ReactNode }) => children
}));
jest.mock('../../../services/hooks/use-organization', () => {
	const member = {
		employeeId: 'employee-1',
		employee: { user: { id: 'user-1' } },
		totalWorkedTasks: [
			{ id: 'task-1', duration: 7200 },
			{ id: 'task-2', duration: 5400 }
		],
		totalTodayTasks: []
	};
	const organizationTeam = { currentTeam: { members: [member] } };
	return { useOrganizationTeam: () => organizationTeam };
});
jest.mock('../../../services/hooks/features/use-authentificate-user', () => ({
	__esModule: true,
	default: () => ({ user: { id: 'user-1' } })
}));
jest.mock('../estimate-block/components/profile-info-with-time', () => ({ __esModule: true, default: () => null }));
jest.mock('../details-block/components/property-label', () => ({ PropertyLabel: () => null }));
jest.mock('./time-progress', () => ({ Progress: () => null }));
jest.mock('../../../i18n', () => ({ translate: (key: string) => key }));
jest.mock('../../../theme', () => ({ useAppTheme: () => ({ colors: { primary: '#282048' } }) }));

describe("a task's Time", () => {
	it('follows the task the page loads after mounting, never keeping the first one', async () => {
		await render(<TimeBlock />);
		expect(screen.getByText('2h : 0m')).toBeTruthy();

		await act(async () => {
			runInAction(() => {
				mockTaskStore.detailedTask = { id: 'task-2', members: [] };
			});
		});

		expect(screen.getByText('1h : 30m')).toBeTruthy();
	});
});
