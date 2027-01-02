/** @jest-environment jsdom */
import { render } from '@testing-library/react';

const mockRoomProps = jest.fn();
let mockChoices: Record<string, unknown> | null = null;

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('roomName=stand-up') }));
jest.mock('@/core/components/layouts/app/authenticator', () => ({ withAuthentication: (Page: unknown) => Page }));
jest.mock('@/core/components', () => ({ Meta: () => null }));
jest.mock('@/core/hooks/auth', () => ({ useAuthenticateUser: () => ({ user: { name: 'Marie Example' } }) }));
jest.mock('@/core/hooks/common/use-live-kit', () => ({
	useTokenLiveKit: () => ({ token: 'room-token', issuedAt: 0, error: null, retry: jest.fn(), refresh: jest.fn() })
}));
jest.mock('@/core/hooks/meetings/use-meeting-room-flow', () => ({
	useMeetingRoomFlow: () => ({ stage: 'room', choices: mockChoices, leave: jest.fn(), rejoin: jest.fn() })
}));
jest.mock('@/core/components/optimized-components/meet', () => ({
	LazyLiveKit: (props: unknown) => {
		mockRoomProps(props);
		return null;
	},
	preloadLiveKit: jest.fn()
}));
jest.mock('../meet-room-skeleton', () => ({ LiveKitMeetPageSkeleton: () => null }));
jest.mock('../meet-room-error', () => ({ MeetRoomError: () => null }));
jest.mock('../pre-join/meet-pre-join', () => ({ MeetPreJoin: () => null }));
jest.mock('../room/meet-left', () => ({ MeetLeft: () => null }));

import LiveKitPage from './page-component';

describe('LiveKitPage', () => {
	it.each([
		['nothing was chosen', null, true, true],
		['the filter was turned off', { noiseFilter: false, browserNoiseSuppression: false }, false, false],
		["the filter was turned off before it drove the browser's own", { noiseFilter: false }, false, true]
	])('opens the room as the person wants it where %s', (_case, choices, noiseFilter, noiseSuppression) => {
		mockChoices = choices;

		render(<LiveKitPage />);

		expect(mockRoomProps).toHaveBeenLastCalledWith(expect.objectContaining({ noiseFilter, noiseSuppression }));
	});
});
