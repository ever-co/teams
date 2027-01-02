import { accessOfError } from '@/core/hooks/meetings/use-media-preview';

type RoomDevice = 'camera' | 'microphone';

/** The message that says why a camera or a microphone did not open in the room, as the devices check would. */
export function deviceFailureMessage(device: RoomDevice, error: unknown) {
	const access = accessOfError(error);
	if (access === 'denied') {
		return 'meetings.DEVICES_BLOCKED';
	}
	if (access !== 'missing') {
		return 'meetings.DEVICES_BUSY';
	}
	if (device === 'camera') {
		return 'meetings.CAMERA_MISSING';
	}
	return 'meetings.MICROPHONE_MISSING';
}
