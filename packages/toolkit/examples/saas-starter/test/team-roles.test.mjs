// Who may invite and remove the members of a team: node --test test/*.test.mjs (from this example).
// esbuild bundles the real actions, queries and schema; the database, Next and the other services are the stubs below.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { before, beforeEach, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = createRequire(import.meta.url)('esbuild');

const stubs = {
	'drizzle-orm': `
		export const relations = () => ({});
		export const and = (...all) => ({ all });
		export const eq = (field, value) => ({ field, value });
		export const isNull = (field) => ({ field });
		export const desc = (field) => ({ field });
		export const sql = () => ({});`,
	// A column knows its table and its key, so the database below can answer the fields a query selects.
	'drizzle-orm/pg-core': `
		const column = () => {
			const self = {};
			for (const step of ['primaryKey', 'notNull', 'default', 'defaultNow', 'unique', 'references']) {
				Object.defineProperty(self, step, { value: () => self });
			}
			return self;
		};
		export const serial = column;
		export const varchar = column;
		export const text = column;
		export const timestamp = column;
		export const integer = column;
		export const pgTable = (table, columns) => {
			Object.entries(columns).forEach(([key, field]) => Object.assign(field, { table, key }));
			return Object.defineProperty(columns, 'tableName', { value: table });
		};`,
	// The caller's own rows. A joined read of whole rows and a read of the invitations find nothing.
	drizzle: `
		const rowOf = (table) => globalThis.__rows[table.tableName];
		const valueOf = (field) => field.tableName ? rowOf(field) : globalThis.__rows[field.table][field.key];
		const read = (fields) => {
			let table;
			let isJoined = false;
			const answer = () => {
				if (fields) {
					return [Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, valueOf(field)]))];
				}
				const row = isJoined ? undefined : rowOf(table);
				return row ? [row] : [];
			};
			const query = {
				from: (from) => { table = from; return query; },
				leftJoin: () => { isJoined = true; return query; },
				where: () => query,
				limit: async () => answer()
			};
			return query;
		};
		const write = (kind, table, values) => globalThis.__writes.push({ kind, table: table.tableName, values });
		export const db = {
			select: read,
			insert: (table) => ({ values: async (values) => write('insert', table, values) }),
			delete: (table) => ({ where: async () => write('delete', table) })
		};`,
	'next/headers': `export const cookies = async () => ({ get: () => ({ value: 'session' }), delete() {} });`,
	'next/navigation': `export const redirect = () => { throw new Error('redirect'); };`,
	'@/lib/auth/session': `
		export const verifyToken = async () => ({ user: { id: 7 }, expires: '2999-01-01T00:00:00.000Z' });
		export const comparePasswords = async () => false;
		export const hashPassword = async () => '';
		export const setSession = async () => {};`,
	'@/lib/auth/teams-handoff': `
		export const CHECKOUT_HANDOFF_MAX_AGE_S = 0;
		export const clearTeamsHandoff = async () => {};
		export const connectTeamsAccount = async () => {};`,
	'@/lib/payments/stripe': `export const createCheckoutSession = async () => {};`
};

const stubPlugin = {
	name: 'stubs',
	setup(build) {
		build.onResolve({ filter: /.*/ }, ({ path: wanted }) => {
			const name = /(^|\/)drizzle$/.test(wanted) ? 'drizzle' : wanted;
			if (name in stubs) {
				return { path: name, namespace: 'stub' };
			}
			return undefined;
		});
		build.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: name }) => ({ contents: stubs[name] }));
	}
};

let actions;

before(async () => {
	const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'team-roles-')), 'actions.mjs');
	await esbuild.build({
		entryPoints: [path.join(root, 'app', '(login)', 'actions.ts')],
		bundle: true,
		format: 'esm',
		platform: 'node',
		alias: { '@': root },
		plugins: [stubPlugin],
		outfile,
		logLevel: 'error'
	});
	actions = await import(pathToFileURL(outfile).href);
});

beforeEach(() => {
	globalThis.__writes = [];
});

/** Signs in a person whose account says owner, as every sign-up does, with `teamRole` in their team. */
function signInAs(teamRole) {
	globalThis.__rows = {
		users: { id: 7, email: 'marie@example.com', role: 'owner', deletedAt: null },
		team_members: { id: 3, userId: 7, teamId: 1, role: teamRole }
	};
}

const writesTo = (table) => globalThis.__writes.filter((written) => written.table === table);

const invitation = () => {
	const form = new FormData();
	form.set('email', 'paul@example.com');
	form.set('role', 'owner');
	return form;
};

// The action takes the id as a number, which a caller can send and a form cannot.
const removal = () => new Map([['memberId', 4]]);

test('a member of the team can neither invite nor remove anyone', async () => {
	signInAs('member');

	const invited = await actions.inviteTeamMember({}, invitation());
	const removed = await actions.removeTeamMember({}, removal());

	assert.equal(invited.error, 'You must be a team owner to invite new members');
	assert.equal(removed.error, 'You must be a team owner to remove members');
	assert.deepEqual(globalThis.__writes, []);
});

test('an owner of the team still invites and removes', async () => {
	signInAs('owner');

	const invited = await actions.inviteTeamMember({}, invitation());
	const removed = await actions.removeTeamMember({}, removal());

	assert.equal(invited.success, 'Invitation sent successfully');
	assert.equal(removed.success, 'Team member removed successfully');
	assert.equal(writesTo('invitations')[0].values.teamId, 1);
	assert.equal(writesTo('team_members')[0].kind, 'delete');
});

async function loadTeamRole() {
	const source = fs.readFileSync(path.join(root, 'lib', 'auth', 'team-role.ts'), 'utf8');
	const { code } = await esbuild.transform(source, { loader: 'ts', format: 'esm' });
	return await import(`data:text/javascript,${encodeURIComponent(code)}`);
}

test('the invite form is open to an owner of the team only, whatever the account itself says', async () => {
	const { ownsTeam } = await loadTeamRole();
	const team = {
		teamMembers: [
			{ role: 'owner', user: { id: 1 } },
			{ role: 'member', user: { id: 2 } }
		]
	};

	assert.equal(ownsTeam(team, 1), true);
	assert.equal(ownsTeam(team, 2), false);
	assert.equal(ownsTeam(team, 3), false);
	assert.equal(ownsTeam(undefined, 1), false);
});

test('nobody is told to be an owner before the team and the account have loaded', async () => {
	const { isKnownNonOwner } = await loadTeamRole();
	const team = { teamMembers: [{ role: 'owner', user: { id: 1 } }] };

	assert.equal(isKnownNonOwner(undefined, { id: 1 }), false);
	assert.equal(isKnownNonOwner(team, undefined), false);
	assert.equal(isKnownNonOwner(team, { id: 1 }), false);
	assert.equal(isKnownNonOwner(team, { id: 2 }), true);
	assert.equal(isKnownNonOwner(null, { id: 1 }), true);
});
