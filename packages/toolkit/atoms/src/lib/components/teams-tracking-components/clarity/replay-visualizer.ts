import type { Data, Layout } from 'clarity-visualize';
import { Visualizer } from 'clarity-visualize';

/*
 * A recording is markup that a member's browser sent, and an administrator plays it in a frame that shares the origin of
 * the app around it. The visualizer copies every tag and attribute it is given, so what could run is taken out first.
 *
 * The frame keeps `allow-scripts`: without it Safari calls no listener that the app adds to the frame, and no browser
 * starts a recorded video on its own.
 */

/** The blank page a recording is drawn in. The policy is a second lock: it stays when the recording replaces the markup. */
export const REPLAY_PAGE =
	'<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="script-src \'none\'"></head><body></body></html>';

/** Hidden and inert, and it keeps the place its neighbours are inserted next to. */
const INERT_TAG = 'TEMPLATE';
const SCRIPT_TAG = /^(iframe:)?(svg:)?script$/i;
const DOCTYPE_TAG = /^(iframe:)?\*D$/;
const RUNNING_ATTRIBUTE = /^(on.*|srcdoc)$/i;
/** At the start, or in the list of values of an SVG animation. */
const SCRIPT_ADDRESS = /(^|;)(javascript|vbscript):/i;
/** What browsers skip in an address before they read its scheme. */
const SKIPPED_IN_ADDRESS = /[\p{Cc}\s]/gu;
/** Leads nowhere, and still looks like the link it was. */
const EMPTY_ADDRESS = '#';

function isScriptAddress(value: string): boolean {
	const address = value.replace(SKIPPED_IN_ADDRESS, '');
	return SCRIPT_ADDRESS.test(address);
}

function isRefresh(name: string, value: string): boolean {
	return name.toLowerCase() === 'http-equiv' && value.trim().toLowerCase() === 'refresh';
}

function isKept([name, value]: [string, string]): boolean {
	return !RUNNING_ATTRIBUTE.test(name) && !isRefresh(name, value);
}

function safeValue(value: string): string {
	if (isScriptAddress(value)) {
		return EMPTY_ADDRESS;
	}
	return value;
}

/** The doctype is the one node written as text, so an identifier must not close it. */
function safeDoctypeValue(value: string): string {
	return value.replace(/[<>]/g, '');
}

function safeAttributes(node: Layout.DomData): Layout.DomData['attributes'] {
	const entries = Object.entries(node.attributes ?? {}).map(([name, value]): [string, string] => [name, String(value)]);
	if (DOCTYPE_TAG.test(node.tag)) {
		return Object.fromEntries(entries.map(([name, value]) => [name, safeDoctypeValue(value)]));
	}
	return Object.fromEntries(entries.filter(isKept).map(([name, value]) => [name, safeValue(value)]));
}

function safeNode(node: Layout.DomData): Layout.DomData {
	const safe = { ...node };
	if (node.attributes) {
		safe.attributes = safeAttributes(node);
	}
	if (SCRIPT_TAG.test(node.tag)) {
		safe.tag = INERT_TAG;
	}
	return safe;
}

function isDomEvent(event: Data.DecodedEvent | Layout.DomEvent): event is Layout.DomEvent {
	const data: unknown = event.data;
	return Array.isArray(data) && data.some((node) => typeof node?.tag === 'string');
}

/** The same event, with nothing in its markup that could run. Every other kind of event is answered as it came. */
export function withoutScripts<Event extends Data.DecodedEvent | Layout.DomEvent>(event: Event): Event {
	if (!isDomEvent(event)) {
		return event;
	}
	return { ...event, data: event.data.map(safeNode) };
}

/** The visualizer every replay uses: nothing it draws can run in the app around the frame. */
export function createReplayVisualizer(): Visualizer {
	const visualizer = new Visualizer();
	const drawPage = visualizer.dom;
	const drawEvents = visualizer.render;
	visualizer.dom = async (event) => {
		await drawPage(event && withoutScripts(event));
	};
	visualizer.render = async (events) => {
		await drawEvents(events.map(withoutScripts));
	};
	return visualizer;
}
