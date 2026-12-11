import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';
import { BASE_URL } from './helpers/api';

export class CustomermatesApi implements ICredentialType {
	name = 'customermatesApi';

	displayName = 'Customermates API';

	icon = 'file:customermates.svg' as const;

	documentationUrl =
		'https://github.com/customermates/n8n-nodes-crm?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Customermates API key',
		},
		{
			displayName: 'Base URL',
			name: 'baseURL',
			type: 'string',
			required: true,
			default: BASE_URL,
			placeholder: 'https://crm.example.com',
			description:
				'Address of your Customermates instance. Keep https://customermates.com for Cloud; for self-hosted enter the address you open in the browser (its BASE_URL), e.g. https://crm.example.com.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-api-key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			// No fallback host: an empty Base URL fails the test instead of sending the key to another instance.
			baseURL: '={{$credentials.baseURL}}',
			// Any authenticated member may read the record model; /users/me needs the users permission.
			method: 'POST',
			url: '/api/v1/model/read',
			body: { typeIds: [] },
		},
	};
}
