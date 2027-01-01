/** What the app uses of the add-on noise filter. Only the deployments that want it install the package. */
declare module '@livekit/krisp-noise-filter' {
	import type { AudioProcessorOptions, Track, TrackProcessor } from 'livekit-client';

	export function isKrispNoiseFilterSupported(): boolean;
	export function KrispNoiseFilter(): TrackProcessor<Track.Kind.Audio, AudioProcessorOptions>;
}
