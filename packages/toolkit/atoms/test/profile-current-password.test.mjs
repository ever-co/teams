// The kit's profile form asks for the current password only once the API refuses a change of address without it:
// node --test test/*.test.mjs (from packages/toolkit/atoms). bundle-kit.mjs bundles the form with its hooks; the UI
// kit, the translations (a translation is its key) and the API call are stand-ins.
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

const USER = {
	id: 'user-1',
	tenantId: 'tenant-1',
	email: 'ayla@example.com',
	firstName: 'Maria',
	lastName: 'Brandt',
	phoneNumber: '',
	preferredLanguage: 'en',
	timeFormat: '24',
	timeZone: 'UTC'
};
const NEW_ADDRESS = 'ayla.new@example.com';
const REQUIRED = { statusCode: 400, error: 'Bad Request', message: 'Required', code: 'CURRENT_PASSWORD_REQUIRED' };
const INVALID = { statusCode: 400, error: 'Bad Request', message: 'Invalid', code: 'CURRENT_PASSWORD_INVALID' };

// An API that takes the code e-mailed to the current address in place of the password
const REQUIRED_OR_CODE = { ...REQUIRED, acceptsEmailCode: true };
const CODE_REQUIRED = { ...REQUIRED_OR_CODE, message: 'Enter the code', code: 'CURRENT_EMAIL_CODE_REQUIRED' };
const CODE_INVALID = { ...REQUIRED_OR_CODE, message: 'Invalid code', code: 'CURRENT_EMAIL_CODE_INVALID' };

const nothing = 'export const Nothing = () => null;';
const standIns = {
	'@ever-teams/api': `export const ApiCall = async (request) => globalThis.callApi(request);
		export const updateUser = async (input) => globalThis.saveUser(input);
		export const uploadFile = async () => ({});`,
	'@ever-teams/toolkit-ui': `import { createElement } from 'react';
		export const cn = (...names) => names.filter(Boolean).join(' ');
		export const Input = (props) => createElement('input', props);
		export const InputField = ({ label, name, ...props }) => createElement('div', null,
			createElement('label', { htmlFor: name }, label), createElement('input', { id: name, name, ...props }));
		export const Select = () => null;
		export const ThemedButton = ({ children, ...props }) => createElement('button', props, children);
		export const toast = () => {};
		export const reportError = () => {};
		export const getErrorMessage = (error) => String(error);`,
	'react-i18next': 'const t = (key) => key; export const useTranslation = () => ({ t });',
	'lucide-react': 'export const LoaderCircle = () => null; export const Lock = () => null;',
	'/hooks/useAccessToken': "export const useAccessToken = () => ({ accessToken: 'token-1' });",
	'./useAccessToken': "export const useAccessToken = () => ({ accessToken: 'token-1' });",
	'/context/teams-context': `export const useTeamsContext = () => ({ authenticatedUser: globalThis.signedInUser,
		setAuthenticatedUser() {}, selectedOrganization: 'org-1' });`,
	'/teams-provider/kit-options': 'export const useKitOptions = () => ({ api: undefined });',
	'/i18n/language-switch': 'export const languagesAndFlags = [];',
	'/i18n/init': 'export default { services: { resourceStore: { data: {} } } };',
	'/utils/time-zone': "export const timeZones = ['UTC'];",
	'./teams-profile-photo-form': `${nothing} export const TeamsProfilePhotoForm = Nothing;`,
	'/footers/component-footer': `${nothing} export const TeamsTimerFooter = Nothing;`
};

function standInOf(imported) {
	return Object.keys(standIns).find((name) => imported === name || (name.startsWith('/') && imported.endsWith(name)));
}

let React;
let act;
let createRoot;
let kit;
let removeBundle;
let root;
let container;
let saved;
let answers;
let calls;
let callAnswers;

before(async () => {
	const bundle = await bundleKit({
		name: 'profile-current-password',
		entry: `export { TeamsProfileForm } from '${kitSources}/components/forms/teams-profile-form.tsx';
			export { useProfileForm } from '${kitSources}/hooks/useProfileForm.ts';`,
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

beforeEach(async () => {
	saved = [];
	answers = [];
	calls = [];
	callAnswers = [];
	globalThis.signedInUser = USER;
	globalThis.callApi = (request) => {
		calls.push(request);
		return callAnswers.shift() ?? { data: { status: 200, message: 'OK' } };
	};
	globalThis.saveUser = ({ body }) => {
		saved.push({ ...body });
		return answers.shift() ?? USER;
	};
	container = document.body.appendChild(document.createElement('div'));
	root = createRoot(container);
	await act(async () => root.render(React.createElement(kit.TeamsProfileForm)));
});

afterEach(async () => {
	await act(async () => root?.unmount());
	container.remove();
});

const inputNamed = (name) => container.querySelector(`input[name="${name}"]`);

async function type(name, value) {
	const input = inputNamed(name);
	const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
	await act(async () => {
		setValue.call(input, value);
		input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
	});
}

async function save() {
	await act(async () => {
		container
			.querySelector('form')
			.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
	});
}

const buttonNamed = (label) => [...container.querySelectorAll('button')].find((button) => button.textContent === label);

async function press(label) {
	await act(async () => buttonNamed(label).click());
}

async function changeAddressUntilRefusedWith(refusal) {
	answers.push(refusal);
	await type('email', NEW_ADDRESS);
	await save();
}

const changeAddressUntilAsked = () => changeAddressUntilRefusedWith(REQUIRED);

test('a change of address the API takes shows no field and sends none', async () => {
	await type('email', NEW_ADDRESS);
	await save();

	assert.equal(saved.length, 1);
	assert.equal('currentPassword' in saved[0], false);
	assert.equal(inputNamed('currentPassword'), null);
});

test('the field shows with the focus once the API asks, and what was typed stays', async () => {
	await changeAddressUntilAsked();

	const field = inputNamed('currentPassword');
	assert.equal(document.activeElement, field);
	assert.equal(field.type, 'password');
	assert.equal(field.getAttribute('autocomplete'), 'current-password');
	const labels = [...container.querySelectorAll('label')].map((label) => label.textContent);
	assert.ok(labels.includes('PASSWORD_UPDATE_FORM.current_password :'), 'labelled as the other fields of the form');
	assert.equal(inputNamed('email').value, NEW_ADDRESS);
	assert.match(container.textContent, /PROFILE\.current_password_needed/);
	assert.match(container.textContent, /PROFILE\.current_password_unknown/);
});

test('the same save goes again with the password, and the field is gone after it', async () => {
	await changeAddressUntilAsked();
	await type('currentPassword', 'typed-password');
	await save();

	assert.deepEqual(saved[1], { ...saved[0], currentPassword: 'typed-password' });
	assert.equal(inputNamed('currentPassword'), null);
});

test('a wrong password is said at the field', async () => {
	await changeAddressUntilAsked();
	answers.push(INVALID);
	await type('currentPassword', 'not-it');
	await save();

	const alert = container.querySelector('[role="alert"]');
	assert.equal(alert.textContent, 'PROFILE.current_password_wrong');
	assert.equal(inputNamed('currentPassword').getAttribute('aria-describedby'), alert.id);
});

test('nothing is sent while the field is empty', async () => {
	await changeAddressUntilAsked();
	await save();

	assert.equal(saved.length, 1);
	assert.equal(container.querySelector('[role="alert"]').textContent, 'PROFILE.current_password_needed');
});

test('another refusal is told, and typing the password lets the person save again', async () => {
	await changeAddressUntilAsked();
	answers.push({ statusCode: 429, error: 'Too Many Requests', message: 'Try again later' });
	await type('currentPassword', 'typed-password');
	await save();
	const button = container.querySelector('form button');
	assert.match(container.textContent, /Try again later/);
	assert.equal(button.disabled, true);

	await type('currentPassword', 'typed-again');
	assert.doesNotMatch(container.textContent, /Try again later/);
	assert.equal(button.disabled, false);
});

test("a site's own form on the hook still gets the refusal in its errors", async () => {
	let form;
	const OwnForm = () => {
		form = kit.useProfileForm();
		return null;
	};
	await act(async () => root.render(React.createElement(OwnForm)));
	await act(async () => form.handleInputChange({ target: { name: 'email', value: NEW_ADDRESS } }));
	answers.push(REQUIRED);
	await act(async () => form.handleSubmit({ preventDefault() {} }));

	assert.deepEqual(form.errors, [REQUIRED.message]);
	assert.equal(form.currentPassword.isAsked, false);
});

test('the e-mailed code is not offered by an API that does not say it takes one', async () => {
	await changeAddressUntilAsked();

	assert.equal(buttonNamed('PROFILE.email_code_use'), undefined);
	assert.equal(buttonNamed('PROFILE.email_code_send'), undefined);
});

test('the e-mailed code is offered under the password and goes to the current address once asked for', async () => {
	await changeAddressUntilRefusedWith(REQUIRED_OR_CODE);
	assert.equal(inputNamed('currentPassword').type, 'password');
	await type('currentPassword', 'typed-password');
	await press('PROFILE.email_code_use');

	const field = inputNamed('currentEmailCode');
	assert.equal(inputNamed('currentPassword'), null);
	assert.equal(document.activeElement, field);
	assert.equal(field.type, 'text');
	assert.equal(field.getAttribute('autocomplete'), 'one-time-code');
	assert.equal(field.value, '');
	assert.match(container.textContent, /PROFILE\.email_code_needed/);
	assert.deepEqual(calls, []);

	await press('PROFILE.email_code_send');
	assert.deepEqual(calls, [
		{ path: '/auth/signin.email', method: 'POST', body: { email: USER.email, codeOnly: true } }
	]);
	assert.match(container.textContent, /PROFILE\.email_code_sent/);
	assert.ok(buttonNamed('PROFILE.email_code_send_again'));
	assert.equal(saved.length, 1, 'neither button saves the form');
});

test('the same save goes again with the code in place of the password', async () => {
	await changeAddressUntilRefusedWith(REQUIRED_OR_CODE);
	await press('PROFILE.email_code_use');
	await press('PROFILE.email_code_send');
	await type('currentEmailCode', ' ab12cd34 ');
	await save();

	assert.deepEqual(saved[1], { ...saved[0], currentEmailCode: 'AB12CD34' });
	assert.equal(inputNamed('currentEmailCode'), null);
});

test('the way back to the password sends the password alone', async () => {
	await changeAddressUntilRefusedWith(REQUIRED_OR_CODE);
	await press('PROFILE.email_code_use');
	await type('currentEmailCode', 'AB12CD34');
	await press('PROFILE.email_code_use_password');
	assert.equal(inputNamed('currentPassword').value, '');
	await type('currentPassword', 'typed-password');
	await save();

	assert.deepEqual(saved[1], { ...saved[0], currentPassword: 'typed-password' });
});

test('an account without a password is asked for the code only', async () => {
	await changeAddressUntilRefusedWith(CODE_REQUIRED);

	assert.ok(inputNamed('currentEmailCode'));
	assert.ok(buttonNamed('PROFILE.email_code_send'));
	assert.equal(buttonNamed('PROFILE.email_code_use_password'), undefined);
});

test('a wrong or expired code is said at the field, and a new one empties it', async () => {
	await changeAddressUntilRefusedWith(CODE_REQUIRED);
	await press('PROFILE.email_code_send');
	answers.push(CODE_INVALID);
	await type('currentEmailCode', 'WRONG123');
	await save();
	const alert = container.querySelector('[role="alert"]');
	assert.equal(alert.textContent, 'PROFILE.email_code_wrong');
	assert.equal(inputNamed('currentEmailCode').getAttribute('aria-describedby'), alert.id);
	assert.equal(buttonNamed('PROFILE.email_code_use_password'), undefined);

	await press('PROFILE.email_code_send_again');
	assert.equal(calls.length, 2);
	assert.equal(container.querySelector('[role="alert"]'), null);
	assert.equal(inputNamed('currentEmailCode').value, '');
});

test('a new code typed before the answer about sending it stays', async () => {
	await changeAddressUntilRefusedWith(CODE_REQUIRED);
	const sending = Promise.withResolvers();
	callAnswers.push(sending.promise);
	await type('currentEmailCode', 'OLD1CODE');
	await press('PROFILE.email_code_send');
	await type('currentEmailCode', 'NEW1CODE');

	await act(async () => sending.resolve({ data: { status: 200, message: 'OK' } }));

	assert.equal(inputNamed('currentEmailCode').value, 'NEW1CODE');
	assert.ok(buttonNamed('PROFILE.email_code_send_again'));
});

test('the proof that was sent stays on screen until the answer comes', async () => {
	await changeAddressUntilRefusedWith(REQUIRED_OR_CODE);
	await press('PROFILE.email_code_use');
	await type('currentEmailCode', 'WRONG123');
	const saving = Promise.withResolvers();
	answers.push(saving.promise);
	await save();

	await press('PROFILE.email_code_use_password');
	await press('PROFILE.email_code_send');
	await act(async () => saving.resolve(CODE_INVALID));

	assert.ok(inputNamed('currentEmailCode'));
	assert.equal(container.querySelector('[role="alert"]').textContent, 'PROFILE.email_code_wrong');
	assert.deepEqual(calls, []);
});

for (const [name, answer, sentence] of [
	['too many requests', { statusCode: 429, message: 'Too Many Requests' }, 'PROFILE.email_code_too_many'],
	['a refusal', { statusCode: 500, message: 'Internal Server Error' }, 'PROFILE.email_code_not_sent'],
	['no answer', Promise.reject.bind(Promise, new Error('offline')), 'PROFILE.email_code_not_sent']
]) {
	test(`a code that was not sent is said at the field: ${name}`, async () => {
		await changeAddressUntilRefusedWith(CODE_REQUIRED);
		globalThis.callApi = () => (typeof answer === 'function' ? answer() : answer);
		await press('PROFILE.email_code_send');

		assert.equal(container.querySelector('[role="alert"]').textContent, sentence);
		assert.ok(buttonNamed('PROFILE.email_code_send'), 'and it can be asked for again');
		await type('currentEmailCode', 'AB12CD34');
		assert.equal(container.querySelector('[role="alert"]'), null);
	});
}

test("a site's own form that draws the password alone is not asked for a code", async () => {
	let form;
	const OwnForm = () => {
		form = kit.useProfileForm({ asksCurrentPassword: true });
		return null;
	};
	await act(async () => root.render(React.createElement(OwnForm)));
	await act(async () => form.handleInputChange({ target: { name: 'email', value: NEW_ADDRESS } }));
	answers.push(REQUIRED_OR_CODE, CODE_REQUIRED);
	await act(async () => form.handleSubmit({ preventDefault() {} }));
	assert.equal(form.currentPassword.isAsked, true);
	assert.equal(form.currentPassword.hasChoice, false);

	await act(async () => form.currentPassword.type('typed-password'));
	await act(async () => form.handleSubmit({ preventDefault() {} }));
	assert.equal(saved[1].currentPassword, 'typed-password');
	assert.deepEqual(form.errors, [CODE_REQUIRED.message]);
	assert.equal(form.currentPassword.usesEmailCode, false);
});

test('with the old address back, the rest of the profile saves without the password', async () => {
	await changeAddressUntilAsked();
	await type('email', USER.email);
	await type('firstName', 'Marie');
	assert.equal(inputNamed('currentPassword'), null);
	await save();

	assert.equal(saved[1].firstName, 'Marie');
	assert.equal('currentPassword' in saved[1], false);
});
