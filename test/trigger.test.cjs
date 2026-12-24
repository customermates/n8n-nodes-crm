// Unit tests of the trigger's webhook lifecycle, run against the compiled sources in .test-dist (npm test).
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { CustomermatesTrigger } = require('../.test-dist/CustomermatesTrigger.node.js');

const { checkExists, delete: remove } = new CustomermatesTrigger().webhookMethods.default;

function fakeContext(httpRequest, baseURL = 'https://crm.example.com') {
	const logs = [];
	const staticData = { webhookId: 'hook-1', secret: 'secret-1' };
	const context = {
		getCredentials: async () => ({ apiKey: 'key-1', baseURL }),
		getNode: () => ({
			id: 'node',
			name: 'Customermates Trigger',
			type: 'test',
			typeVersion: 1,
			position: [0, 0],
			parameters: {},
		}),
		getWorkflowStaticData: () => staticData,
		helpers: { httpRequest },
		logger: {
			warn: (message) => logs.push(['warn', message]),
			error: (message) => logs.push(['error', message]),
		},
	};
	return { context, logs, staticData };
}

const failing = async () => {
	throw Object.assign(new Error('Request failed'), {
		response: { status: 404, data: { error: 'not found' } },
	});
};

describe('webhook lifecycle', () => {
	it('keeps an active webhook and logs nothing', async () => {
		const { context, logs } = fakeContext(async () => ({ id: 'hook-1', enabled: true }));
		assert.equal(await checkExists.call(context), true);
		assert.deepEqual(logs, []);
	});

	it('logs a webhook that cannot be read and asks for a new one', async () => {
		const { context, logs } = fakeContext(failing);
		assert.equal(await checkExists.call(context), false);
		assert.equal(logs.length, 1);
		assert.equal(logs[0][0], 'warn');
		assert.match(logs[0][1], /hook-1 could not be read.*404/);
	});

	it('logs a webhook that cannot be removed and keeps its ID', async () => {
		const { context, logs, staticData } = fakeContext(failing);
		assert.equal(await remove.call(context), false);
		assert.equal(logs[0][0], 'error');
		assert.match(logs[0][1], /hook-1 could not be removed.*404/);
		assert.equal(staticData.webhookId, 'hook-1');
	});

	it('never logs a key that was pasted into the Base URL by mistake', async () => {
		const { context, logs } = fakeContext(failing, 'key-1');
		assert.equal(await checkExists.call(context), false);
		assert.equal(await remove.call(context), false);
		assert.equal(logs.length, 2);
		for (const [, message] of logs) {
			assert.match(message, /not an http\(s\) address/);
			assert.doesNotMatch(message, /key-1/);
		}
	});

	it('forgets a removed webhook', async () => {
		const { context, logs, staticData } = fakeContext(async () => ({ id: 'hook-1' }));
		assert.equal(await remove.call(context), true);
		assert.deepEqual(staticData, {});
		assert.deepEqual(logs, []);
	});
});
