export enum TimerSource {
	'MOBILE' = 'MOBILE',
	'BROWSER' = 'BROWSER',
	'DESKTOP' = 'DESKTOP',
	'BROWSER_EXTENSION' = 'BROWSER_EXTENSION',
	'HUBSTAFF' = 'HUBSTAFF',
	'UPWORK' = 'UPWORK',
	'TEAMS' = 'TEAMS',
	// Gauzy's stored source value for time logged by Ever Teams' former timer app: kept as stored (shown as "Teams (legacy)")
	'CLOC' = 'CLOC',
	// A timer embedded in another product through this kit. APIs that predate it refuse it (see the timer requests).
	'EMBED' = 'EMBED'
}

export enum LogType {
	TRACKED = 'TRACKED',
	MANUAL = 'MANUAL',
	IDLE = 'IDLE',
	RESUMED = 'RESUMED'
}
