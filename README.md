# @customermates/n8n-nodes-crm

This is an n8n community node package for [Customermates](https://customermates.com), a source-available CRM for small client-facing teams. It brings Customermates into your n8n workflows: create, find, update, delete and restore the records of any list (for example contacts, organizations, deals, services, tasks and the lists you configure yourself) and react to record events.

The node works with Customermates Cloud and with a self-hosted Community Edition. Messaging and Social Relation operations and the messaging, calendar and social trigger events need Customermates Cloud, from the Pro plan; see [What needs Customermates Cloud](#what-needs-customermates-cloud).

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `@customermates/n8n-nodes-crm`.

This package is not in n8n's list of verified community nodes. That has two effects:

- You need a self-hosted n8n. n8n Cloud installs verified community nodes only.
- **n8n 3** refuses to install or update unverified community nodes by default. Set `N8N_UNVERIFIED_PACKAGES_ENABLED=true` on your n8n instance to install or update this one. Set it before you upgrade from n8n 2 as well: n8n's [3.0 breaking changes](https://docs.n8n.io/changelog/v30-breaking-changes) announce that installed unverified nodes stop loading without it.

## Operations

> **Version 2 is a breaking release.** It targets the configurable Customermates API, where contacts, organizations, deals, services, tasks and every list you create are records of one generic record API. Workflows built with version 1 must be migrated; see [Migrating from version 1](#migrating-from-version-1).

### Record

Works with the records of every list in your workspace, such as Contacts or Deals. A new self-hosted workspace starts with no lists; create them in Customermates first. Pick the **List** from a dropdown, then pick **fields by name**; both dropdowns are loaded from your workspace configuration (`POST /api/v1/model/read`).

- **Create** - Create a record with field values, assigned users, messaging channels and links to other records
- **Get** - Get a record by ID, optionally with its linked records
- **Get Many** - Search, filter (by field, including calculated ones, plus Created At, Updated At and Assigned To; not by channels), sort and page through the records of a list
- **Update** - Set, append to or clear field values; change assigned users, channels and links. **Append** adds text after the current value of a Text or Formatted text field, with a blank line in between (Markdown for Formatted text). An update that only appends never conflicts with a concurrent edit
- **Delete** - Move a record (with its sub-list rows and cascaded records) to Trash, where it stays restorable for 30 days; returns the `trashBatchId`. **Delete Permanently** deletes it at once and erases its values from history
- **Restore** - Restore a record from Trash, by record ID or by the `trashBatchId` of its delete

With **Simplify** on (the default), records are returned as `{ id, listId, list, version, createdAt, updatedAt, assignedUserIds, fields: { "<Field name>": <value> } }`, plus `links` when you include linked records and `channels` when the list has a Channels field: choice fields return option labels, currency fields `{ value, currency }`, date ranges `{ start, end }` and Formatted text plain text. Turn it off for the raw API response with typed values keyed by field ID.

Values are entered as text: choice fields take the option label (or ID), multiple values are comma-separated (in a Text field with several values, one per line), date ranges use `start,end`, currency accepts `120.50 EUR`, and Formatted text takes plain text (blank lines separate paragraphs). Address fields take one line such as `Hauptstr. 1, 10115 Berlin, DE` (street, postal code and city, optional two-letter country) or a JSON object with `street`, `line2`, `postalCode`, `city`, `region` and `countryCode`. File fields take the IDs of files already uploaded to Customermates, comma-separated (for example the IDs a Get of another record returns). Except in Text, Formatted text and URL fields, a JSON object with a `kind` property (for example `{"kind":"decimal","value":"10","currency":null}`) is sent unchanged.

### List

- **Get Many** - List the lists (record types) of the workspace
- **Get** - Get a list with its fields (type, choice options, calculated or not) and relationships

### Trash

- **Get Many** - List Trash items (records, lists, fields, relationships, views, widgets, routines, Knowledge Base pages), filtered by kind, list or text
- **Restore** - Restore Trash items by ID, or everything one delete moved to Trash by its batch ID
- **Delete Permanently** - Permanently delete Trash items; the node previews the impact and confirms it with the returned impact hash

### Messaging

Needs Customermates Cloud, from the Pro plan.

- **Get Connected Accounts** - List the messaging accounts connected in Customermates
- **Get Thread** - Get a conversation thread with its messages
- **Get Many Threads** - Search conversation threads
- **Send Chat Message** - Send a chat message in an existing thread
- **Send Email** - Send an email from a connected account
- **Start Chat** - Start a new chat conversation (WhatsApp, LinkedIn incl. InMail/Sales Navigator/Recruiter, Instagram, Telegram)

### Social Relation

Needs Customermates Cloud, from the Pro plan.

- **Get Many** - List received or sent connection requests of a connected LinkedIn or Instagram account
- **Send Invitation** - Send a connection request, optionally with a message
- **Accept Invitation** - Accept a received connection request
- **Cancel Invitation** - Withdraw a sent or refuse a received connection request

### Webhook Trigger

The Customermates Trigger node listens for events in Customermates:

- **Record events** for every list: `record.created`, `record.updated`, `record.deleted` (the record **moved to Trash**; it can still be restored), `record.restored` (carries the values after restore) and `record.deletedPermanently` (carries only the record reference, because its values are erased). Optionally limit record events to one **List**, and record updates to changes of selected **fields**.
- Messaging events (Customermates Cloud, from the Pro plan): message received/updated/deleted, message reaction, email received/deleted, chat updated/deleted
- Calendar events (Customermates Cloud, from the Pro plan): calendar changed, calendar event changed
- Social events (Customermates Cloud, from the Pro plan): relation created

A record deleted with **Delete Permanently** first emits `record.deleted` and then `record.deletedPermanently`.

Each item carries `event`, `eventId`, `deliveryId`, `actorId`, `timestamp` and `data`. Retries keep the same `eventId`; deduplicate on it. For record events, `data` holds `causeId`, `cause.kind` (`mutation`, `configuration` or `system`) and `record`:

- `record.ref` - `typeId` (the list) and `recordId`
- `record.schemaRevision`, `record.beforeVersion` and `record.afterVersion` (`null` before a create and after a delete)
- `record.fields[]` - one entry per field the event changed (every set field for `record.created` and `record.restored`), each `{ fieldId, before, after }` where `before`/`after` carry the field's `label`, `valueType`, choice `options` and its typed `value` (`{ state: "value", value: { kind, … } }`)
- `record.assignments` (`{ before, after }` user IDs), `record.identities` (channels), `record.links` and `record.related` (linked records with titles)

Values are redacted by the current access of the user who owns the webhook. `record.deletedPermanently` carries only `ref` and `schemaRevision`: its `fields` are empty because the values are erased.

The trigger registers and removes its webhook automatically (a webhook that Customermates paused or disabled is replaced on the next activation) when you activate or deactivate the workflow. On activation it generates a signing secret and subscribes to your selected events; every delivery is verified against the `X-Webhook-Signature` header (HMAC-SHA-256 of the raw body) and mismatches are rejected. No manual webhook setup is required.

## Migrating from version 1

Version 1 used one resource per entity and fixed fields; the API it called is gone. Re-open every workflow that uses the Customermates node or trigger and change it as follows. Credentials are unchanged and keep working.

| Version 1                                                   | Version 2                                                                                                                                                                   |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resource **Contact / Organization / Deal / Service / Task** | Resource **Record**, and pick the list (Contacts, Organizations, Deals, Services, Tasks)                                                                                    |
| Create with First Name, Last Name, Name, Amount             | Create with **Fields**: add each field by name, for example First name, Last name, Name                                                                                     |
| Custom Field Values (custom column + value)                 | Ordinary **Fields**: custom columns are fields of the list                                                                                                                  |
| Notes                                                       | The list's **Formatted text** field; use Update with Mode **Append** to add to it                                                                                           |
| Emails / Messaging Channels                                 | **Additional Fields > Channels**; an email address is a channel with the provider Email                                                                                     |
| Contact/Organization/Deal/Service/Task/User IDs on a record | **Additional Fields > Links** (Create) or **Link Changes** (Update), and **Assigned User Names or IDs**                                                                     |
| Deal Services with quantity                                 | Create Line item records in the Deal's Line items sub-list and link them to the deal and service                                                                            |
| Get Many with Search Term and Sort By                       | Get Many with **Options > Search**, **Sort Field** and **Filters**                                                                                                          |
| Delete (permanent)                                          | Delete moves to **Trash**; enable **Delete Permanently** for the old behavior. **Restore** brings it back                                                                   |
| Output fields `firstName`, `name`, `customFieldValues`, …   | With Simplify: `fields["First name"]`, `fields["Name"]`, … ; without: typed values by field ID                                                                              |
| Trigger events `contact.created`, `deal.updated`, …         | `record.created`, `record.updated`, … with **List** set to Contacts, Deals, …; `*.deleted` now means moved to Trash, plus `record.restored` and `record.deletedPermanently` |
| Trigger payload `data.<entity>` fields                      | `data.record.ref` and `data.record.fields[]` with `label`, `before` and `after`                                                                                             |

A workflow that still uses a version 1 resource, or a trigger that still lists a version 1 event, fails with an error that points to this guide.

**Rollback:** to go back, reinstall `@customermates/n8n-nodes-crm@1.4.0` and restore the version 1 workflows from your n8n history or export. Version 1 only works against a Customermates instance without the configurable record API; Customermates Cloud and current self-hosted releases have that API.

## Credentials

To use this node, you need a Customermates API key.

### Prerequisites

1. A Customermates workspace: Cloud at [https://customermates.com](https://customermates.com), or your own self-hosted instance
2. An API key: in Customermates open **Settings > Connections > API keys** and create one (your role needs API access)

### Setup

1. In n8n, add the Customermates credentials
2. Enter your API key
3. **Base URL**: keep `https://customermates.com` for Cloud. For a self-hosted instance enter the address you open in the browser, the same value as its `BASE_URL` (for example `https://crm.example.com`). If n8n runs in the same Docker network, you can enter `http://customermates-app:4000` here instead; leave the instance's `BASE_URL` as it is. The field is required; an empty value is refused instead of falling back to Cloud, so a self-hosted key is never sent to another instance
4. Save: n8n tests the credentials against `<Base URL>/api/v1/model/read`

For more about API keys, see the [Customermates documentation](https://customermates.com/docs/api-keys).

### What needs Customermates Cloud

Record, List and Trash operations and the record events of the trigger work with Customermates Cloud and with a self-hosted Community Edition. The self-hosted instance must be able to reach n8n's webhook URL; it allows private addresses for webhooks by default.

Messaging and Social Relation operations and the messaging, calendar and social trigger events need accounts connected in Customermates Cloud, from the Pro plan. A self-hosted instance has no connected accounts: **Get Connected Accounts** returns an empty list and the other operations fail, most of them with "Messaging is available on Customermates Cloud (Pro plan or higher)".

On Customermates Cloud the trigger needs a plan with webhooks. The Free plan has none; see [n8n on the Free plan](https://customermates.com/docs/n8n#n8n-on-the-free-plan) and the [pricing page](https://customermates.com/pricing).

## Compatibility

- **Minimum n8n version**: 2.0.0
- **Tested with**: n8n 3.7.6, 2.50.20 and 2.0.0. For n8n 3, see [Installation](#installation)
- **Customermates**: version 2 of this package requires the configurable record API (`/api/v1/records`, `/api/v1/model`, `/api/v1/trash`). Use version 1.x against an instance without it.

## Usage

1. Add the Customermates node to your workflow
2. Configure the Customermates credentials with your API key and Base URL
3. Select the resource (Record, List, Trash, Messaging, or Social Relation) and operation; for records, pick the list
4. Fill in the required fields for your selected operation
5. Execute the workflow

### Webhook Triggers

1. Add the Customermates Trigger node to your workflow
2. Select which events you want to listen to, and optionally the list
3. Activate (publish) the workflow: the node registers its webhook in Customermates automatically (and removes it when you deactivate)
4. The workflow will trigger automatically when selected events occur

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/installation-and-management)
- [Customermates and n8n](https://customermates.com/docs/n8n)
- [Customermates Website](https://customermates.com)
- [Customermates API Documentation](https://customermates.com/docs/openapi); every instance also serves its OpenAPI document at `<Base URL>/api/v1/openapi`
- [n8n Documentation](https://docs.n8n.io/)

## About Customermates

Customermates is a source-available CRM for small client-facing teams:

- **Your own data model**: configurable lists, fields, relationships and calculations
- **Automation**: REST API, webhooks, n8n and an MCP server for your own AI client
- **Unified inbox** (Customermates Cloud, from the Pro plan): email, LinkedIn, WhatsApp, Instagram, Telegram and Messenger beside each client
- **Two editions**: the managed Customermates Cloud, or the Community Edition on your own server; see [Compare editions](https://customermates.com/docs/compare-editions)
- **Where the data lies**: managed cloud with its database in the AWS Frankfurt region, a [DPA](https://customermates.com/dpa), and every subprocessor, including US providers, listed on the [subprocessors page](https://customermates.com/subprocessors); on your own server when you self-host
- **Licence**: Customermates is under the Sustainable Use License, see [Licence](https://customermates.com/docs/licence); this node package is under the MIT License
- **Plans and prices**: [customermates.com/pricing](https://customermates.com/pricing)
