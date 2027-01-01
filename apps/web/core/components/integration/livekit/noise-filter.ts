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

/** A restart that failed leaves a microphone that captures nothing, still with the constraints it had before. */
function hasLostCapture(track: LocalAudioTrack) {
	return !track.isMuted && track.mediaStreamTrack.readyState === 'ended';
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
 * after the person left the room.
 */
export function applyNoiseFilter(track: LocalAudioTrack, isOn: boolean, isInUse: () => boolean): Promise<boolean> {
	const lastChange = lastChanges.get(track) ?? Promise.resolve();
	const applyNext = () => changeNoiseFilter(track, isOn, isInUse);
	const change = lastChange.then(applyNext, applyNext);
	lastChanges.set(track, change);
	return change;
}
