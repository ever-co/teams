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

async function setBrowserNoiseSuppression(track: LocalAudioTrack, isOn: boolean) {
	const isAlreadySet = track.constraints.noiseSuppression === isOn;
	if (isAlreadySet || !canBrowserSuppressNoise()) {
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

async function changeNoiseFilter(track: LocalAudioTrack, isOn: boolean): Promise<boolean> {
	const hasAddOnFilter = Boolean(track.getProcessor());
	if (!isOn) {
		if (hasAddOnFilter) {
			await track.stopProcessor();
		}
		await setBrowserNoiseSuppression(track, false);
		return true;
	}
	await setBrowserNoiseSuppression(track, true);
	if (hasAddOnFilter) {
		return true;
	}
	const addOnFilter = await createAddOnFilter();
	if (addOnFilter) {
		await track.setProcessor(addOnFilter);
		return true;
	}
	return canBrowserSuppressNoise();
}

const lastChanges = new WeakMap<LocalAudioTrack, Promise<unknown>>();

/**
 * Takes the noise out of a microphone, or leaves it in. The browser does it, and the add-on filter on top of it where the
 * deployment has one. Resolves to false when neither can. Changes of one microphone run one after the other, so the last
 * one asked for is the one that stays.
 */
export function applyNoiseFilter(track: LocalAudioTrack, isOn: boolean): Promise<boolean> {
	const lastChange = lastChanges.get(track) ?? Promise.resolve();
	const applyNext = () => changeNoiseFilter(track, isOn);
	const change = lastChange.then(applyNext, applyNext);
	lastChanges.set(track, change);
	return change;
}
