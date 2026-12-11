// Unit tests of the value conversion for Address and File fields, run against the compiled sources (npm test).
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { addressValue, fileValue, toTypedValue } = require('../.test-dist/helpers/model.js');

const address = { valueType: 'address', options: [] };
const file = { valueType: 'file', options: [] };
const FILE_A = '6969caa5-f57d-421c-99e5-4a356f9b4eeb';
const FILE_B = '091EA156-0531-4550-B0AD-02F84B44A774';

describe('address values', () => {
	it('reads street, postal code, city and a two-letter country from one line', () => {
		assert.deepEqual(toTypedValue(address, 'Hauptstr. 1, 10115 Berlin, DE'), {
			kind: 'address',
			value: { street: 'Hauptstr. 1', postalCode: '10115', city: 'Berlin', countryCode: 'de' },
		});
	});

	it('reads a street and city without postal code, and an extra line', () => {
		assert.deepEqual(addressValue('Unit 4\n1 Main Road, Leeds'), {
			kind: 'address',
			value: { street: 'Unit 4', line2: '1 Main Road', city: 'Leeds' },
		});
	});

	it('takes every leading word with a digit as the postal code', () => {
		assert.deepEqual(addressValue('10 Downing Street, SW1A 2AA London, gb'), {
			kind: 'address',
			value: {
				street: '10 Downing Street',
				postalCode: 'SW1A 2AA',
				city: 'London',
				countryCode: 'gb',
			},
		});
	});

	it('accepts a JSON object of the parts and lowers the country code', () => {
		assert.deepEqual(
			toTypedValue(
				address,
				'{"street":"Hauptstr. 1","city":"Berlin","countryCode":"DE","extra":"x"}',
			),
			{ kind: 'address', value: { street: 'Hauptstr. 1', city: 'Berlin', countryCode: 'de' } },
		);
		assert.deepEqual(toTypedValue(address, { postalCode: '10115', city: 'Berlin' }), {
			kind: 'address',
			value: { postalCode: '10115', city: 'Berlin' },
		});
	});

	it('still passes a typed value with "kind" through unchanged', () => {
		const typed = { kind: 'address', value: { city: 'Berlin' } };
		assert.deepEqual(toTypedValue(address, JSON.stringify(typed)), typed);
	});
});

describe('file values', () => {
	it('takes comma- or line-separated file IDs', () => {
		assert.deepEqual(toTypedValue(file, `${FILE_A}, ${FILE_B}`), {
			kind: 'file',
			value: [FILE_A, FILE_B.toLowerCase()],
		});
		assert.deepEqual(fileValue(`${FILE_A}\n`), { kind: 'file', value: [FILE_A] });
	});

	it('refuses text that is not a file ID and names it', () => {
		assert.throws(() => toTypedValue(file, 'invoice.pdf'), /"invoice\.pdf" is not a file ID/);
		assert.throws(() => fileValue(`${FILE_A}, nope`), /"nope" is not a file ID/);
	});

	it('treats an empty input as no value', () => {
		assert.equal(toTypedValue(file, '  '), null);
	});
});
