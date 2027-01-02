/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockApplyNoiseFilter = jest.fn();
const mockToastError = jest.fn();
let mockMicrophoneTrack: { track: unknown } | undefined;

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { error: (message: string) => mockToastError(message) } }));
jest.mock('livekit-client', () => ({
	LocalAudioTrack: class {},
	Track: { Source: { Camera: 'camera', Microphone: 'microphone' } }
}));
jest.mock('@livekit/components-react', () => ({
	useMaybeLayoutContext: () => null,
	useLocalParticipant: () => ({ microphoneTrack: mockMicrophoneTrack }),
	MediaDeviceMenu: () => null,
	TrackToggle: ({ children }: { children: ReactNode }) => <button type="button">{children}</button>
}));

jest.mock('./noise-filter', () => ({
	MicrophoneClosedError: jest.requireActual('./noise-filter').MicrophoneClosedError,
	applyNoiseFilter: (track: unknown, isOn: boolean, isInUse: () => boolean) => mockApplyNoiseFilter(track, isOn, isInUse)
}));

import { LocalAudioTrack } from 'livekit-client';
import { MicrophoneClosedError } from './noise-filter';
import { NoiseFilterChoiceContext, SettingsMenu } from './settings-livekit';

const noiseFilterSwitch = () => screen.getByRole('switch', { name: 'meetings.NOISE_FILTER' });

describe('SettingsMenu', () => {
	beforeEach(() => {
		mockMicrophoneTrack = undefined;
		mockApplyNoiseFilter.mockReset().mockResolvedValue(true);
	});

	it('starts with the background noise filter the person chose in the video and audio settings', () => {
		render(
			<NoiseFilterChoiceContext.Provider value={false}>
				<SettingsMenu />
			</NoiseFilterChoiceContext.Provider>
		);

		fireEvent.click(screen.getByRole('tab', { name: 'meetings.EFFECTS' }));

		expect(screen.getByRole('switch', { name: 'meetings.NOISE_FILTER' }).getAttribute('aria-checked')).toBe(
			'false'
		);
	});

	it('starts with the filter on when nothing was chosen', () => {
		render(<SettingsMenu />);

		fireEvent.click(screen.getByRole('tab', { name: 'meetings.EFFECTS' }));

		expect(screen.getByRole('switch', { name: 'meetings.NOISE_FILTER' }).getAttribute('aria-checked')).toBe('true');
	});

	it('turns the noise filter of the microphone off and on with the switch', () => {
		const track = new (LocalAudioTrack as unknown as new () => object)();
		mockMicrophoneTrack = { track };
		render(<SettingsMenu />);
		fireEvent.click(screen.getByRole('tab', { name: 'meetings.EFFECTS' }));
		expect(mockApplyNoiseFilter).toHaveBeenLastCalledWith(track, true, expect.any(Function));

		fireEvent.click(noiseFilterSwitch());
		expect(mockApplyNoiseFilter).toHaveBeenLastCalledWith(track, false, expect.any(Function));

		fireEvent.click(noiseFilterSwitch());
		expect(mockApplyNoiseFilter).toHaveBeenLastCalledWith(track, true, expect.any(Function));
	});

	it('leaves the microphone as the room opened it while a filter that starts off is not used', () => {
		mockMicrophoneTrack = { track: new (LocalAudioTrack as unknown as new () => object)() };
		render(
			<NoiseFilterChoiceContext.Provider value={false}>
				<SettingsMenu />
			</NoiseFilterChoiceContext.Provider>
		);

		expect(mockApplyNoiseFilter).not.toHaveBeenCalled();
	});

	it('tells the noise filter when the room has released the microphone', () => {
		const publication: { track: unknown } = { track: new (LocalAudioTrack as unknown as new () => object)() };
		mockMicrophoneTrack = publication;
		render(<SettingsMenu />);
		const isInUse = mockApplyNoiseFilter.mock.calls[0][2];
		expect(isInUse()).toBe(true);

		publication.track = undefined;

		expect(isInUse()).toBe(false);
	});

	describe('when a change of the filter closed the microphone', () => {
		const closeMicrophoneOnChange = (reason: Error) => {
			const track = Object.assign(new (LocalAudioTrack as unknown as new () => object)(), {
				constraints: { noiseSuppression: true }
			});
			mockMicrophoneTrack = { track };
			mockApplyNoiseFilter.mockImplementation(async (_track: unknown, isOn: boolean) => {
				if (!isOn) {
					throw new MicrophoneClosedError(reason);
				}
				return true;
			});
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
		};

		afterEach(() => jest.restoreAllMocks());

		it.each([
			['NotAllowedError', 'meetings.DEVICES_BLOCKED'],
			['NotFoundError', 'meetings.MICROPHONE_MISSING'],
			['NotReadableError', 'meetings.DEVICES_BUSY']
		])('says why on %s, and shows the filter the microphone still has', async (name, message) => {
			closeMicrophoneOnChange(Object.assign(new Error('refused'), { name }));
			render(<SettingsMenu />);
			fireEvent.click(screen.getByRole('tab', { name: 'meetings.EFFECTS' }));

			fireEvent.click(noiseFilterSwitch());

			await waitFor(() => expect(mockToastError).toHaveBeenCalledWith(message));
			expect(mockToastError).toHaveBeenCalledTimes(1);
			expect(noiseFilterSwitch().getAttribute('aria-checked')).toBe('true');
		});
	});

	it('says so where nothing can take the noise out', async () => {
		mockApplyNoiseFilter.mockResolvedValue(false);
		mockMicrophoneTrack = { track: new (LocalAudioTrack as unknown as new () => object)() };
		render(<SettingsMenu />);
		fireEvent.click(screen.getByRole('tab', { name: 'meetings.EFFECTS' }));

		await waitFor(() => expect(screen.getByText('meetings.NOISE_FILTER_UNSUPPORTED')).toBeTruthy());
		expect(noiseFilterSwitch().getAttribute('aria-checked')).toBe('false');
	});
});
