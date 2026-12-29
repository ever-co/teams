// What a recording may bring into the replay and the heatmap: node --test test/*.test.mjs (from packages/toolkit/atoms).
// The visualizer copies every tag and attribute it is given into a frame of the app's own origin. A stand-in keeps what
// it is asked to draw.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bundleKit, kitSources } from './bundle-kit.mjs';

const clarity = `${kitSources}/components/teams-tracking-components/clarity`;

const standIns = {
	visualizer: `
		export class Visualizer {
			dom = async (event) => { globalThis.__drawn.push(event); };
			render = async (events) => { globalThis.__drawn.push(...events); };
		}`
};

let kit;
let removeBundle;

before(async () => {
	const { bundled, remove } = await bundleKit({
		name: 'replay-visualizer',
		entry: `export * from '${clarity}/replay-visualizer.ts';`,
		standIns,
		standInOf: (requested) => (requested === 'clarity-visualize' ? 'visualizer' : undefined)
	});
	kit = bundled;
	removeBundle = remove;
});

after(() => {
	removeBundle?.();
	delete globalThis.__drawn;
});

beforeEach(() => {
	globalThis.__drawn = [];
});

const node = (tag, attributes) => ({ id: 1, parent: 0, previous: null, tag, attributes });

/** The nodes drawn for a first page made of `nodes`. */
async function drawnPage(...nodes) {
	await kit.createReplayVisualizer().dom({ time: 0, event: 5, data: nodes });
	return globalThis.__drawn[0].data;
}

test('a page is drawn as it was recorded', async () => {
	const page = [
		node('*D', { name: 'html', publicId: '-//W3C//DTD XHTML 1.0 Strict//EN', systemId: 'http://www.w3.org/TR/xhtml1' }),
		node('META', { 'http-equiv': 'content-type', content: 'text/html' }),
		node('A', { href: 'https://site.example.com/?next=javascript:', class: 'online', target: '_blank' }),
		node('P', { title: 'Learn javascript: the basics', style: 'color: red' }),
		{ ...node('*T'), value: 'javascript: <script>' },
		node('svg:path', { d: 'M0 0' })
	];

	assert.deepEqual(await drawnPage(...page), page);
});

test('no handler, script or page of its own comes with a tag', async () => {
	const drawn = await drawnPage(
		node('IMG', { src: 'a.png', onerror: 'run()', ONLOAD: 'run()' }),
		node('IFRAME', { SRCDOC: '<p>', title: 'Map' }),
		node('META', { 'HTTP-EQUIV': ' Refresh ', content: '0;url=/' }),
		node('SCRIPT', { src: 'a.js' }),
		node('svg:script', { href: 'a.js' })
	);

	assert.deepEqual(
		drawn.map(({ tag, attributes }) => [tag, attributes]),
		[
			['IMG', { src: 'a.png' }],
			['IFRAME', { title: 'Map' }],
			['META', { content: '0;url=/' }],
			['TEMPLATE', { src: 'a.js' }],
			['TEMPLATE', { href: 'a.js' }]
		]
	);
});

test('an address that runs leads nowhere, however it is written', async () => {
	const drawn = await drawnPage(
		node('A', { href: 'javascript:run()' }),
		node('BUTTON', { formaction: ' Java\tScript:run()' }),
		node('svg:a', { 'xlink:href': '\u0001javascript:run()' }),
		node('svg:animate', { attributeName: 'href', values: '/a; javascript:run()' })
	);

	assert.deepEqual(
		drawn.map(({ attributes }) => attributes),
		[{ href: '#' }, { formaction: '#' }, { 'xlink:href': '#' }, { attributeName: 'href', values: '#' }]
	);
});

test('a doctype cannot be closed by its identifiers', async () => {
	const [doctype] = await drawnPage(node('*D', { name: 'html', publicId: '', systemId: '"><img src=x onerror="run()">' }));

	assert.equal(doctype.attributes.name, 'html');
	assert.doesNotMatch(doctype.attributes.systemId, /[<>]/);
});

test('the changes played later follow the same rule, and the other events pass as they are', async () => {
	const click = { time: 2, event: 9, data: { x: 1, y: 2, target: 4 } };
	const change = { time: 1, event: 6, data: [node('BUTTON', { onclick: 'run()', id: 'save' })] };

	await kit.createReplayVisualizer().render([change, click]);

	const [drawnChange, drawnClick] = globalThis.__drawn;
	assert.deepEqual(drawnChange.data[0].attributes, { id: 'save' });
	assert.equal(drawnClick, click);
	assert.equal(change.data[0].attributes.onclick, 'run()');
});

for (const name of ['basic-clarity-replay.tsx', 'clarity-replay.tsx', 'clarity-heatmap.tsx']) {
	test(`${name} draws with that visualizer, in a page that runs no script`, () => {
		const source = fs.readFileSync(path.join(clarity, name), 'utf8');

		assert.match(kit.REPLAY_PAGE, /Content-Security-Policy" content="script-src 'none'"/);
		assert.match(source, /createReplayVisualizer\(\)/);
		assert.match(source, /REPLAY_PAGE\b(?!,)/);
		assert.doesNotMatch(source, /new Visualizer\(/);
	});
}
