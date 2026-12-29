/*
 * The compose stacks publish databases, their consoles and the object storage on this computer only.
 *
 * Docker publishes a port written as `5432:5432` on every network interface, past the host's own firewall rules on
 * Linux. PostgreSQL and MinIO start with a default password here, and the other services below ask for none.
 *
 * Run from anywhere, without `yarn install`: node --test tools/docker/compose-published-ports.test.mjs
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCAL_BY_DEFAULT = '${GAUZY_INFRA_HOST:-127.0.0.1}:';

/** The services people and browsers use. Every other published port has to be local by default. */
const PUBLIC_SERVICES = new Set([
	'api',
	'webapp',
	'webapp-dev',
	// The browser sends its events to the collector
	'jitsu'
]);

/** Every `ports:` entry of a compose file, with the service it belongs to. */
function publishedPorts(compose) {
	const published = [];
	let service = null;
	let serviceIndent = null;
	let isInPorts = false;

	for (const line of compose.split(/\r?\n/)) {
		if (/^\s*(#|$)/.test(line)) {
			continue;
		}
		const key = /^( +)([\w-]+):\s*$/.exec(line);
		serviceIndent ??= key?.[1];
		if (key && key[1] === serviceIndent) {
			service = key[2];
		}
		const entry = /^\s+- (?:'([^']+)'|"([^"]+)"|(\S+))/.exec(line);
		if (isInPorts && entry) {
			published.push({ service, port: entry[1] ?? entry[2] ?? entry[3] });
			continue;
		}
		isInPorts = /^\s+ports:\s*$/.test(line);
	}

	return published;
}

const files = readdirSync(ROOT).filter((name) => /^docker-compose.*\.yml$/.test(name));

test('finds the databases, the consoles and the object storage of the full stack', () => {
	const compose = readFileSync(join(ROOT, 'docker-compose.infra.yml'), 'utf8');
	const services = new Set(publishedPorts(compose).map(({ service }) => service));

	for (const name of ['db', 'pgweb', 'redis', 'elasticsearch', 'cube', 'minio']) {
		assert.ok(services.has(name), name);
	}
});

for (const name of files) {
	test(`${name}: only the app's own ports are open to other computers by default`, () => {
		const open = publishedPorts(readFileSync(join(ROOT, name), 'utf8'))
			.filter(({ service }) => !PUBLIC_SERVICES.has(service))
			.filter(({ port }) => !port.startsWith(LOCAL_BY_DEFAULT))
			.map(({ service, port }) => `${service} ${port}`);

		assert.deepEqual(open, []);
	});
}
