// The kit's password form sends the current password with the new one: node --test test/*.test.mjs (from
// packages/toolkit/atoms). bundle-kit.mjs bundles the hook; the API calls are stand-ins that record what they are given.
import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { bundleKit, kitSources } from './bundle-kit.mjs';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const USER = { id: 'user-1', tenantId: 'tenant-1', email: 'ayla@example.com', employee: { organizationId: 'org-1' } };

const standIns = {
	'@ever-teams/api': `export const authLogin = async (input) => globalThis.signIn(input);
		export const updateUser = async (input) => globalThis.saveUser(input);`,
	'@ever-teams/toolkit-ui': `export const toast = () => {};
		export const getErrorMessage = (error) => String(error);`,
	'teams-context': `export const useTeamsContext = () => ({ authenticatedUser: globalThis.signedInUser });`,
	'kit-options': 'export const useKitOptions = () => ({ api: undefined });'
};

function standInOf(imported) {
	if (imported.endsWith('/context/teams-context')) {
		return 'teams-context';
	}
	if (imported.endsWith('/teams-provider/kit-options')) {
		return 'kit-options';
	}
	return imported in standIns ? imported : undefined;
}

let React;
let act;
let createRoot;
let kit;
let removeBundle;
let root;
let form;
let saved;

before(async () => {
	const bundle = await bundleKit({
		name: 'password-update',
		entry: `export { usePasswordUpdateForm } from '${kitSources}/hooks/usePasswordUpdateForm.ts';`,
		standIns,
		standInOf
	});
	kit = bundle.bundled;
	removeBundle = bundle.remove;
	React = require('react');
	act = React.act;
	createRoot = require('react-dom/client').createRoot;
});

after(() => removeBundle?.());

beforeEach(() => {
	saved = [];
	globalThis.signedInUser = USER;
	globalThis.signIn = () => ({ token: 'token-1', user: USER });
	globalThis.saveUser = (input) => {
		saved.push(input);
		return USER;
	};
});

afterEach(async () => {
	await act(async () => root?.unmount());
});

function PasswordForm() {
	form = kit.usePasswordUpdateForm();
	return null;
}

async function submitPasswords({ current, next }) {
	root = createRoot(document.createElement('div'));
	await act(async () => root.render(React.createElement(PasswordForm)));
	const type = (name, value) => act(async () => form.handleChange({ target: { name, value } }));
	await type('current', current);
	await type('new', next);
	await type('confirm', next);
	await act(async () => form.handleSubmit({ preventDefault() {} }));
}

test('the save carries the current password the person typed, with the new one', async () => {
	await submitPasswords({ current: 'typed-password', next: 'new-password' });

	assert.equal(saved.length, 1);
	assert.deepEqual(saved[0].body, {
		hash: 'new-password',
		currentPassword: 'typed-password',
		organizationId: 'org-1',
		tenantId: 'tenant-1'
	});
});

test('a wrong current password is still refused by the sign-in, and nothing is saved', async () => {
	globalThis.signIn = () => ({ statusCode: 401, message: 'Unauthorized' });

	await submitPasswords({ current: 'not-it', next: 'new-password' });

	assert.deepEqual(saved, []);
	assert.deepEqual(form.errors, ['Current password is incorrect']);
});
