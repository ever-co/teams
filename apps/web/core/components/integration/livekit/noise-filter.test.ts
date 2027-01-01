/** @jest-environment jsdom */
import type { LocalAudioTrack } from 'livekit-client';

const mockIsAddOnSupported = jest.fn();
const mockAddOnFilter = { name: 'add-on' };

jest.mock(
	'@livekit/krisp-noise-filter',
	() => ({
		isKrispNoiseFilterSupported: () => mockIsAddOnSupported(),
		KrispNoiseFilter: () => mockAddOnFilter
	}),
	{ virtual: true }
);

import { applyNoiseFilter } from './noise-filter';

function microphone({ noiseSuppression, processor }: { noiseSuppression: boolean; processor?: object }) {
	return {
		constraints: { deviceId: 'mic-2', echoCancellation: true, noiseSuppression, voiceIsolation: noiseSuppression },
		isMuted: false,
		mediaStreamTrack: { readyState: 'live' },
		getProcessor: () => processor,
		setProcessor: jest.fn().mockResolvedValue(undefined),
		stopProcessor: jest.fn().mockResolvedValue(undefined),
		restartTrack: jest.fn().mockResolvedValue(undefined)
	};
}

function apply(track: ReturnType<typeof microphone>, isOn: boolean, isInUse = () => true) {
	return applyNoiseFilter(track as unknown as LocalAudioTrack, isOn, isInUse);
}

function browserSuppressesNoise(noiseSuppression: boolean) {
	Object.defineProperty(navigator, 'mediaDevices', {
		configurable: true,
		value: { getSupportedConstraints: () => ({ noiseSuppression }) }
	});
}

describe('applyNoiseFilter', () => {
	beforeEach(() => browserSuppressesNoise(true));

	describe('in a deployment without the add-on filter', () => {
		beforeEach(() => mockIsAddOnSupported.mockReturnValue(false));

		it('leaves a microphone alone that the browser already captures with its noise suppression', async () => {
			const track = microphone({ noiseSuppression: true });

			await expect(apply(track, true)).resolves.toBe(true);

			expect(track.restartTrack).not.toHaveBeenCalled();
			expect(track.setProcessor).not.toHaveBeenCalled();
		});

		it("turns the browser's noise suppression off on the same microphone", async () => {
			const track = microphone({ noiseSuppression: true });

			await apply(track, false);

			expect(track.restartTrack).toHaveBeenCalledWith({
				deviceId: 'mic-2',
				echoCancellation: true,
				noiseSuppression: false,
				voiceIsolation: false
			});
		});

		it("turns the browser's noise suppression on again", async () => {
			const track = microphone({ noiseSuppression: false });

			await expect(apply(track, true)).resolves.toBe(true);

			expect(track.restartTrack).toHaveBeenCalledWith(
				expect.objectContaining({ deviceId: 'mic-2', noiseSuppression: true })
			);
		});

		it('ends with the last choice when the switch goes off and on faster than the microphone restarts', async () => {
			const track = microphone({ noiseSuppression: true });
			track.restartTrack.mockImplementation(async (constraints) => {
				await new Promise((resolve) => setTimeout(resolve, 5));
				track.constraints = constraints;
			});

			await Promise.all([apply(track, false), apply(track, true)]);

			expect(track.constraints.noiseSuppression).toBe(true);
		});

		it('brings the microphone back when the change before it lost the capture', async () => {
			const track = microphone({ noiseSuppression: true });
			track.restartTrack.mockImplementationOnce(async () => {
				track.mediaStreamTrack.readyState = 'ended';
				throw new Error('The device is busy');
			});
			await expect(apply(track, false)).rejects.toThrow('The device is busy');

			await apply(track, true);

			expect(track.restartTrack).toHaveBeenLastCalledWith(
				expect.objectContaining({ deviceId: 'mic-2', noiseSuppression: true })
			);
		});

		it('does not open the microphone again when the person leaves before a change had its turn', async () => {
			const track = microphone({ noiseSuppression: true });
			let isInUse = true;
			track.restartTrack.mockImplementation(async (constraints) => {
				track.constraints = constraints;
				isInUse = false;
			});

			await Promise.all([apply(track, false, () => isInUse), apply(track, true, () => isInUse)]);

			expect(track.restartTrack).toHaveBeenCalledTimes(1);
		});

		it('says so when the browser has no noise suppression either', async () => {
			browserSuppressesNoise(false);
			const track = microphone({ noiseSuppression: false });

			await expect(apply(track, true)).resolves.toBe(false);

			expect(track.restartTrack).not.toHaveBeenCalled();
		});
	});

	describe('in a deployment with the add-on filter', () => {
		beforeEach(() => mockIsAddOnSupported.mockReturnValue(true));

		it('puts the filter on the microphone', async () => {
			const track = microphone({ noiseSuppression: true });

			await expect(apply(track, true)).resolves.toBe(true);

			expect(track.setProcessor).toHaveBeenCalledWith(mockAddOnFilter);
		});

		it('keeps the filter that is already on', async () => {
			const track = microphone({ noiseSuppression: true, processor: mockAddOnFilter });

			await apply(track, true);

			expect(track.setProcessor).not.toHaveBeenCalled();
		});

		it('takes the filter off', async () => {
			const track = microphone({ noiseSuppression: true, processor: mockAddOnFilter });

			await apply(track, false);

			expect(track.stopProcessor).toHaveBeenCalledTimes(1);
		});
	});
});
