import type { AudioCaptureOptions, LocalAudioTrack } from 'livekit-client';

/** How a microphone is captured with the browser's own noise suppression on, or off. */
export function browserNoiseSuppression(
	isOn: boolean
): Pick<AudioCaptureOptions, 'noiseSuppression' | 'voiceIsolation'> {
	return { noiseSuppression: isOn, voiceIsolation: isOn };
}

function canBrowserSuppressNoise() {
	return Boolean(navigator.mediaDevices?.getSupportedConstraints().noiseSuppression);
}

/** A change closed the microphone and could not open it again. The cause says why. */
export class MicrophoneClosedError extends Error {
	constructor(cause: unknown) {
		super('A noise filter change closed the microphone', { cause });
		this.name = 'MicrophoneClosedError';
	}
}

function isClosed(track: LocalAudioTrack) {
	return track.mediaStreamTrack.readyState === 'ended';
}

/** A restart that failed leaves a microphone that captures nothing, still with the constraints it had before. */
function hasLostCapture(track: LocalAudioTrack) {
	return !track.isMuted && isClosed(track);
}

async function setBrowserNoiseSuppression(track: LocalAudioTrack, isOn: boolean, isInUse: () => boolean) {
	const isAlreadySet = track.constraints.noiseSuppression === isOn && !hasLostCapture(track);
	const canChange = canBrowserSuppressNoise() && isInUse();
	if (isAlreadySet || !canChange) {
		return;
	}
	await track.restartTrack({ ...track.constraints, ...browserNoiseSuppression(isOn) });
}

/** The add-on filter of this deployment, or null where it is not installed or this browser cannot run it. */
async function createAddOnFilter() {
	const { KrispNoiseFilter, isKrispNoiseFilterSupported } = await import('@livekit/krisp-noise-filter');
	if (!isKrispNoiseFilterSupported()) {
		return null;
	}
	return KrispNoiseFilter();
}

async function changeNoiseFilter(track: LocalAudioTrack, isOn: boolean, isInUse: () => boolean): Promise<boolean> {
	const hasAddOnFilter = Boolean(track.getProcessor());
	if (!isOn) {
		if (hasAddOnFilter) {
			await track.stopProcessor();
		}
		await setBrowserNoiseSuppression(track, false, isInUse);
		return true;
	}
	await setBrowserNoiseSuppression(track, true, isInUse);
	const isDone = hasAddOnFilter || !isInUse();
	if (isDone) {
		return true;
	}
	const addOnFilter = await createAddOnFilter();
	if (addOnFilter && isInUse()) {
		await track.setProcessor(addOnFilter);
		return true;
	}
	return canBrowserSuppressNoise();
}

const lastChanges = new WeakMap<LocalAudioTrack, Promise<unknown>>();

/**
 * Takes the noise out of a microphone, or leaves it in. The browser does it, and the add-on filter on top of it where the
 * deployment has one. Resolves to false when neither can. Changes of one microphone run one after the other, so the last
 * one asked for is the one that stays. A microphone that is no longer in use is left alone: changing it would open it again
 * after the person left the room. Where the last change closes the microphone for good, the room shows it as off, and
 * turning it on opens it again.
 */
export function applyNoiseFilter(track: LocalAudioTrack, isOn: boolean, isInUse: () => boolean): Promise<boolean> {
	const lastChange = lastChanges.get(track) ?? Promise.resolve();
	const applyNext = async () => {
		try {
			return await changeNoiseFilter(track, isOn, isInUse);
		} catch (error) {
			const isLastChange = lastChanges.get(track) === change;
			const isMicrophoneLost = isLastChange && isInUse() && isClosed(track);
			if (!isMicrophoneLost) {
				throw error;
			}
			// A microphone shown as off may be turning on right now, and a mute would wait for that and undo it
			if (!track.isMuted) {
				await track.mute();
			}
			throw new MicrophoneClosedError(error);
		}
	};
	const change = lastChange.then(applyNext, applyNext);
	lastChanges.set(track, change);
	return change;
}
