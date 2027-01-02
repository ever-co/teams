/**
 * A start the member asked for without a task is told apart from a body that names none: that one is an older client
 * and takes the task cookie, the other must never start on whatever task the cookie holds.
 */
import { signedIn } from '@/test/auth/guard-answers';

const mockAuthenticatedGuard = jest.fn();
const mockStartTimerRequest = jest.fn();

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: (...args: unknown[]) => mockAuthenticatedGuard(...args)
}));

jest.mock('@/core/services/server/requests', () => ({
	startTimerRequest: (...args: unknown[]) => mockStartTimerRequest(...args),
	getTimerStatusRequest: async () => ({ data: { running: false } }),
	readTodayRange: () => ({})
}));

import { POST } from './route';

const COOKIE_TASK_ID = 'task-of-the-cookie';
const PROJECT_ID = '22222222-2222-4222-8222-222222222222';

function startTimer(body: Record<string, unknown>) {
	const request = new Request('https://app.ever.team/api/timer/start', {
		method: 'POST',
		body: JSON.stringify(body)
	});
	return POST(request);
}

function sentToGauzy(): Record<string, unknown> {
	const [params] = mockStartTimerRequest.mock.calls[0];
	return params;
}

beforeEach(() => {
	mockAuthenticatedGuard.mockResolvedValue({ ...signedIn({ id: 'user-1' }), taskId: COOKIE_TASK_ID });
	mockStartTimerRequest.mockResolvedValue({ data: {} });
});

afterEach(() => {
	jest.clearAllMocks();
});

describe('POST /api/timer/start for a start without a task', () => {
	it("sends no task to Gauzy, not the cookie's and not an empty one", async () => {
		const response = await startTimer({ taskId: null, isBillable: false });

		expect(response.status).toBe(200);
		expect(Object.keys(sentToGauzy())).not.toContain('taskId');
	});

	it('forwards the project, the notes and the billable value of the start', async () => {
		await startTimer({ taskId: null, projectId: PROJECT_ID, description: 'Planning call', isBillable: true });

		expect(sentToGauzy()).toMatchObject({ projectId: PROJECT_ID, description: 'Planning call', isBillable: true });
	});

	it('still takes the cookie task for a body that names none, as an older client expects', async () => {
		await startTimer({ isBillable: false });

		expect(sentToGauzy()).toMatchObject({ taskId: COOKIE_TASK_ID });
	});

	it('sends the task a body names', async () => {
		await startTimer({ taskId: 'task-1' });

		expect(sentToGauzy()).toMatchObject({ taskId: 'task-1' });
	});

	it.each([
		['an empty task', ''],
		['a task that is not a string', 42]
	])('still refuses %s with a 400, without calling Gauzy', async (_case, taskId) => {
		const response = await startTimer({ taskId });

		expect(response.status).toBe(400);
		expect(mockStartTimerRequest).not.toHaveBeenCalled();
	});
});
