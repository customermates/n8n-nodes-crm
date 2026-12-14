// Unit tests of the request helper and the credential, run against the compiled sources in .test-dist (npm test).
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { CustomermatesApi } = require('../.test-dist/CustomermatesApi.credentials.js');
const {
	apiRequest,
	BASE_URL,
	MISSING_BASE_URL_MESSAGE,
	resolveBaseUrl,
} = require('../.test-dist/helpers/api.js');

function fakeContext(credentials) {
	const requests = [];
	const context = {
		getCredentials: async () => credentials,
		getNode: () => ({
			id: 'node',
			name: 'Customermates',
			type: 'test',
			typeVersion: 1,
			position: [0, 0],
			parameters: {},
		}),
		helpers: {
			httpRequest: async (options) => {
				requests.push(options);
				return { ok: true };
			},
		},
	};
	return { context, requests };
}

describe('resolveBaseUrl', () => {
	it('refuses an empty or missing value instead of falling back to Cloud', () => {
		for (const value of ['', '   ', undefined, null]) {
			assert.throws(() => resolveBaseUrl(value), { message: MISSING_BASE_URL_MESSAGE });
		}
	});

	it('removes trailing slashes and surrounding spaces', () => {
		assert.equal(resolveBaseUrl(' https://crm.example.com/// '), 'https://crm.example.com');
		assert.equal(resolveBaseUrl('http://customermates-app:4000/'), 'http://customermates-app:4000');
	});

	it('refuses a value that is not an http(s) address', () => {
		assert.throws(() => resolveBaseUrl('crm.example.com'), /not an http\(s\) address/);
	});
});

describe('apiRequest', () => {
	it('sends no request at all when the Base URL is empty', async () => {
		const { context, requests } = fakeContext({
			apiKey: 'key-of-a-self-hosted-instance',
			baseURL: '',
		});
		await assert.rejects(apiRequest(context, 'POST', '/model/read', {}), (error) =>
			error.message.includes('Set the Base URL'),
		);
		assert.equal(requests.length, 0);
	});

	it('calls the configured instance with the key', async () => {
		const { context, requests } = fakeContext({ apiKey: 'k', baseURL: 'https://crm.example.com/' });
		await apiRequest(context, 'POST', '/model/read', {});
		assert.equal(requests.length, 1);
		assert.equal(requests[0].url, 'https://crm.example.com/api/v1/model/read');
		assert.equal(requests[0].headers['x-api-key'], 'k');
	});
});

describe('credential', () => {
	const credential = new CustomermatesApi();
	const baseUrlField = credential.properties.find((property) => property.name === 'baseURL');

	it('requires the Base URL and shows Cloud as the visible default', () => {
		assert.equal(baseUrlField.required, true);
		assert.equal(baseUrlField.default, BASE_URL);
	});

	it('tests the configured Base URL without a fallback host', () => {
		assert.equal(credential.test.request.baseURL, '={{$credentials.baseURL}}');
		assert.ok(!JSON.stringify(credential.test).includes('||'));
	});
});
