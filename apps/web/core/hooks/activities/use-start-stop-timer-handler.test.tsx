/** @jest-environment jsdom */

/**
 * A team that requires a plan holds a start to its plan: the task it starts on must be in today's plan. A start with
 * no task (#3476) has none to hold back, and goes through the plan prompts as any other.
 */
import { act, renderHook } from '@testing-library/react';
import { Provider, createStore } from 'jotai';
import type { ReactNode } from 'react';

import {
	DAILY_PLAN_ESTIMATE_HOURS_MODAL_DATE,
	DAILY_PLAN_SUGGESTION_MODAL_DATE,
	TASKS_ESTIMATE_HOURS_MODAL_DATE
} from '@/core/constants/config/constants';
import { useStartStopTimerHandler } from './use-start-stop-timer-handler';

const TODAYS_PLAN = { tasks: [{ id: 'planned-task', estimate: 3600 }], workTimePlanned: 1 };

const mockPlanStatus = {
	hasPlan: TODAYS_PLAN as unknown,
	canRunTimer: true,
	activeTeam: { requirePlanToTrack: true },
	activeTeamTask: null as { id: string } | null,
	timerStatus: { running: false }
};

jest.mock('../timer/use-timer-plan-status', () => ({ useTimerPlanStatus: () => mockPlanStatus }));
jest.mock('../timer/use-timer-api', () => ({ ALREADY_TRACKING_TOAST_ID: 'timer-already-tracking' }));
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { warning: jest.fn() } }));

function markEveryPlanPromptSeenToday() {
	const today = new Date().toISOString().split('T')[0];
	window.localStorage.setItem(DAILY_PLAN_SUGGESTION_MODAL_DATE, today);
	window.localStorage.setItem(TASKS_ESTIMATE_HOURS_MODAL_DATE, today);
	window.localStorage.setItem(DAILY_PLAN_ESTIMATE_HOURS_MODAL_DATE, today);
}

function pressStartWith(activeTeamTask: { id: string } | null) {
	mockPlanStatus.activeTeamTask = activeTeamTask;
	const startTimer = jest.fn().mockResolvedValue(undefined);
	const stopTimer = jest.fn();
	const wrapper = ({ children }: { children: ReactNode }) => <Provider store={createStore()}>{children}</Provider>;
	const { result } = renderHook(() => useStartStopTimerHandler({ startTimer, stopTimer }), { wrapper });
	act(() => {
		result.current.startStopTimerHandler();
	});
	return { startTimer, modals: result.current.modals };
}

describe('useStartStopTimerHandler for a team that requires a plan', () => {
	beforeEach(() => {
		window.localStorage.clear();
		markEveryPlanPromptSeenToday();
	});

	it('starts with no task, which has none to leave out of the plan', () => {
		const { startTimer, modals } = pressStartWith(null);

		expect(startTimer).toHaveBeenCalledTimes(1);
		expect(modals.isEnforceTaskModalOpen).toBe(false);
	});

	it("still holds back an active task that today's plan leaves out", () => {
		const { startTimer, modals } = pressStartWith({ id: 'task-left-out' });

		expect(startTimer).not.toHaveBeenCalled();
		expect(modals.isEnforceTaskModalOpen).toBe(true);
	});

	it("starts on an active task that is in today's plan", () => {
		const { startTimer, modals } = pressStartWith({ id: 'planned-task' });

		expect(startTimer).toHaveBeenCalledTimes(1);
		expect(modals.isEnforceTaskModalOpen).toBe(false);
	});
});
