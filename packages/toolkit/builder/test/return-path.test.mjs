// Where the sign-in page sends a person afterwards: node --test test/*.test.mjs (from packages/toolkit/builder).
// esbuild compiles the module.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const esbuild = createRequire(import.meta.url)('esbuild');
const SITE = 'https://builder.example.com';
let returnPathOf;

before(async () => {
	const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'return-path-')), 'return-path.mjs');
	await esbuild.build({
		entryPoints: [path.join(here, '..', 'libs', 'return-path.ts')],
		bundle: true,
		format: 'esm',
		platform: 'neutral',
		outfile,
		logLevel: 'error'
	});
	({ returnPathOf } = await import(pathToFileURL(outfile).href));
});

test('a page of this site is followed, with its query and hash', () => {
	assert.equal(returnPathOf('/blocks', SITE), '/blocks');
	assert.equal(returnPathOf('/builder/demo?id=1#top', SITE), '/builder/demo?id=1#top');
	assert.equal(returnPathOf(`${SITE}/craft?id=2`, SITE), '/craft?id=2');
});

test('without a returnUrl the person lands on the home page', () => {
	assert.equal(returnPathOf(null, SITE), '/');
	assert.equal(returnPathOf('', SITE), '/');
});

test('an address of another site, or one that is not a page, is not followed', () => {
	const refused = [
		'https://other.example.com/auth',
		'//other.example.com',
		'/\\other.example.com',
		'javascript:void(0)',
		'data:text/html,hello',
		'https://'
	];
	for (const returnUrl of refused) {
		assert.equal(returnPathOf(returnUrl, SITE), '/', returnUrl);
	}
});

test('a path of this site never turns into the address of another host', () => {
	assert.equal(returnPathOf(`${SITE}//other.example.com/auth`, SITE), '/other.example.com/auth');
	assert.equal(returnPathOf('/.//other.example.com', SITE), '/other.example.com');
});
