// Unit tests of the idempotency key of record writes, run against the compiled sources (npm test).
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { idempotencyKey } = require('../.test-dist/helpers/model.js');

function key({
	instanceId = 'instance-1',
	establishedAt = 1766500000000,
	executionId = '7',
	runIndex = 0,
	itemIndex = 0,
	operation = 'create',
} = {}) {
	const context = {
		getInstanceId: () => instanceId,
		getExecutionContext: () => ({ version: 1, establishedAt, source: 'trigger' }),
		getExecutionId: () => executionId,
		getNode: () => ({ id: 'node-1', name: 'Customermates' }),
		evaluateExpression: () => runIndex,
	};
	return idempotencyKey(context, itemIndex, operation);
}

describe('idempotency key', () => {
	it('stays the same when a node run is retried', () => {
		assert.equal(key(), key());
	});

	it('differs between two instances with the same execution number', () => {
		assert.notEqual(key(), key({ instanceId: 'instance-2' }));
	});

	it('differs between two executions with the same number that started at different times', () => {
		assert.notEqual(key(), key({ establishedAt: 1766500000001 }));
	});

	it('differs per execution, run, item and operation', () => {
		const keys = [
			key(),
			key({ executionId: '8' }),
			key({ runIndex: 1 }),
			key({ itemIndex: 1 }),
			key({ operation: 'update' }),
		];
		assert.equal(new Set(keys).size, keys.length);
	});

	it('stays within the 200 characters of the API for a long instance ID', () => {
		assert.ok(key({ instanceId: 'x'.repeat(500) }).length <= 200);
	});

	it('stays the same on a retry in an n8n version without execution context', () => {
		const context = {
			getInstanceId: () => 'instance-1',
			getExecutionId: () => '7',
			getNode: () => ({ id: 'node-1', name: 'Customermates' }),
			evaluateExpression: () => 0,
		};
		assert.equal(idempotencyKey(context, 0, 'create'), idempotencyKey(context, 0, 'create'));
	});

	it('is random outside an execution', () => {
		assert.notEqual(key({ executionId: '' }), key({ executionId: '' }));
	});
});
