/**
 * A start without a task (an organization that does not require one) reaches Gauzy with no task in both API modes. The
 * start route takes the task cookie's task for a body that names none, so proxy mode says so with a null.
 */
// apps/web/.env sets NEXT_PUBLIC_GAUZY_API_SERVER_URL, which would otherwise decide the API mode of every case.
jest.mock('@/core/constants/config/constants', () => ({
	...jest.requireActual('@/core/constants/config/constants'),
	GAUZY_API_BASE_SERVER_URL: { value: undefined }
}));

const mockFallbackPost = jest.fn();

jest.mock('../../api.service', () => ({
	...jest.requireActual('../../api.service'),
	getFallbackAPI: async () => ({ post: mockFallbackPost })
}));

import { GAUZY_API_BASE_SERVER_URL } from '@/core/constants/config/constants';
import { timerService } from './timer.service';

const publishedApiOrigin = GAUZY_API_BASE_SERVER_URL as { value: string | undefined };

function sentBodyOf(post: jest.Mock | jest.SpyInstance): Record<string, unknown> {
	const [, body] = post.mock.calls[0];
	return body;
}

beforeEach(() => {
	mockFallbackPost.mockResolvedValue({ data: {} });
});

afterEach(() => {
	jest.restoreAllMocks();
	jest.clearAllMocks();
	publishedApiOrigin.value = undefined;
});

describe('TimerService.startTimer without a task', () => {
	it('tells the start route there is no task, so it never takes the cookie task', async () => {
		await timerService.startTimer({ projectId: 'project-1', isBillable: true });

		const body = sentBodyOf(mockFallbackPost);
		expect(body).toHaveProperty('taskId', null);
		expect(body).toMatchObject({ projectId: 'project-1', isBillable: true });
	});

	it('leaves the task out of the start it sends to Gauzy in direct mode', async () => {
		publishedApiOrigin.value = 'https://api.example.test';
		const post = jest.spyOn(timerService, 'post').mockResolvedValue({ data: {} } as never);
		jest.spyOn(timerService, 'getTimerStatus').mockResolvedValue({ data: {} } as never);

		await timerService.startTimer({ projectId: 'project-1', isBillable: false });

		const sentAsJson = JSON.parse(JSON.stringify(sentBodyOf(post)));
		expect(sentAsJson).not.toHaveProperty('taskId');
		expect(sentAsJson).toMatchObject({ projectId: 'project-1', isBillable: false });
	});

	it('still sends the task of a start that has one, in both modes', async () => {
		await timerService.startTimer({ taskId: 'task-1', isBillable: false });
		const proxyBody = sentBodyOf(mockFallbackPost);

		publishedApiOrigin.value = 'https://api.example.test';
		const post = jest.spyOn(timerService, 'post').mockResolvedValue({ data: {} } as never);
		jest.spyOn(timerService, 'getTimerStatus').mockResolvedValue({ data: {} } as never);
		await timerService.startTimer({ taskId: 'task-1', isBillable: false });
		const directBody = sentBodyOf(post);

		expect(proxyBody).toHaveProperty('taskId', 'task-1');
		expect(directBody).toHaveProperty('taskId', 'task-1');
	});
});
