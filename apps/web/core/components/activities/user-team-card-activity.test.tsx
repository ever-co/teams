/** @jest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { activityTypeState } from '@/core/stores/timer/activity-type';
import UserTeamActivity from './user-team-card-activity';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/core/hooks/auth', () => ({
	useAuthenticateUser: () => ({
		user: { tenantId: 'tenant', employee: { id: 'self', organizationId: 'org' }, role: { name: 'MANAGER' } }
	})
}));
jest.mock('@/core/hooks/roles/use-my-role-permissions-query', () => ({
	useMyRolePermissionsQuery: () => ({ myPermissions: ['CHANGE_SELECTED_EMPLOYEE'], isLoading: false })
}));
jest.mock('@/core/services/client/api/activities', () => ({
	activityService: {
		getDailyActivities: async ({ employeeId, type }: { employeeId: string; type: string }) => [
			{ employeeId, title: `${employeeId} ${type}`, time: '10:00:00', duration: 60 }
		]
	}
}));
jest.mock('@/core/hooks/activities/use-time-slots', () => ({ useTimeSlots: () => ({ timeSlots: [] }) }));
jest.mock('@/core/hooks/users', () => ({ useUserSelectedPage: () => ({}) }));
jest.mock('@/core/hooks/tasks/use-task-filter', () => ({ useTaskFilter: () => ({ tasksFiltered: [] }) }));
jest.mock('@/core/components/optimized-components', () => {
	const tabs = () => jest.requireActual('./optimized-activity-tabs');
	return {
		LazyOptimizedTasksTab: () => null,
		LazyOptimizedScreenshotsTab: () => null,
		LazyOptimizedAppsTab: (props: object) => {
			const { OptimizedAppsTab } = tabs();
			return <OptimizedAppsTab {...props} />;
		},
		LazyOptimizedVisitedSitesTab: (props: object) => {
			const { OptimizedVisitedSitesTab } = tabs();
			return <OptimizedVisitedSitesTab {...props} />;
		}
	};
});
jest.mock('./today-worked-tasks', () => ({ TodayWorkedTasks: () => null }));
jest.mock('./optimized-task-accordion', () => ({ OptimizedTaskAccordion: () => null }));
jest.mock('./activity-tab-labels', () => ({
	ACTIVITY_TAB_LABEL_KEYS: { Tasks: 'Tasks', Screenshots: 'Screenshots', Apps: 'Apps', 'Visited Sites': 'Sites' }
}));
jest.mock('@/core/components/common/segmented-control', () => ({
	SegmentedControl: ({
		items,
		onValueChange
	}: {
		items: { value: string; label: string }[];
		onValueChange: (value: string) => void;
	}) =>
		items.map(({ value, label }) => (
			<button key={value} onClick={() => onValueChange(value)}>
				{label}
			</button>
		))
}));
jest.mock('@/core/components/tasks/daily-plan/day-group', () => ({}));
jest.mock('@/core/components/icons', () => ({ Spinner: () => null }));
jest.mock('../pages/profile/screenshots/screenshoots', () => ({ ScreenshotsTeamList: () => null }));
jest.mock('../pages/profile/visited-Item', () => ({
	__esModule: true,
	default: ({ app }: { app: { title: string } }) => <p>{app.title}</p>
}));
jest.mock('../pages/profile/visited-item-skeleton', () => ({ VisitedItemSkeleton: () => null }));
jest.mock('../pages/profile/tracking-source-empty-state', () => ({ TrackingSourceEmptyState: () => null }));

it.each([
	['Apps', 'APP'],
	['Sites', 'SITE']
])('keeps each member’s %s in their own card when two cards are open', async (tab, type) => {
	const store = createStore();
	const client = new QueryClient();
	// Opening a card also points the page filter at its member
	const openCard = (employeeId: string) =>
		store.set(activityTypeState, { type: 'DATE', member: { employeeId } } as ReturnType<
			typeof activityTypeState.read
		>);
	const cards = (names: string[]) => (
		<QueryClientProvider client={client}>
			<Provider store={store}>
				{names.map((name) => (
					<section key={name} data-testid={name}>
						<UserTeamActivity showActivity canSeeActivity member={{ employeeId: name }} />
					</section>
				))}
			</Provider>
		</QueryClientProvider>
	);
	const card = (name: string) => within(screen.getByTestId(name));

	openCard('alice');
	const view = render(cards(['alice']));
	fireEvent.click(card('alice').getByText(tab));
	await waitFor(() => expect(card('alice').getByText(`alice ${type}`)).toBeTruthy());

	act(() => openCard('bob'));
	view.rerender(cards(['alice', 'bob']));
	fireEvent.click(card('bob').getByText(tab));
	await waitFor(() => expect(card('bob').getByText(`bob ${type}`)).toBeTruthy());
	expect(card('alice').getByText(`alice ${type}`)).toBeTruthy();
	expect(card('alice').queryByText(`bob ${type}`)).toBeNull();
});
