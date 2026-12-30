/**
 * Gauzy adds fields to its records between releases, and a deployed Ever Teams reads them before it knows them.
 * A strict schema refuses the whole answer for one such field, which empties every list built from it.
 */
// Imported through the barrel, as the app does: the zod schema modules import each other in a cycle and
// the barrel sets a working evaluation order.
import * as schemas from '@/core/types/schemas';
import { rolePermissionSchema } from '@/core/types/schemas/role/role-permission-schema';
import { profileActivityResponseSchema } from '@/core/types/schemas/activities/profile-activity.schema';

const answerSchemas = {
	currency: schemas.currencySchema,
	favorite: schemas.favoriteSchema,
	'image asset': schemas.imageAssetSchema,
	integration: schemas.integrationSchema,
	'integration of a tenant': schemas.integrationTenantSchema,
	'integration type': schemas.integrationTypeSchema,
	language: schemas.languageSchema,
	'language of an organization': schemas.organizationLanguageSchema,
	'member of an organization': schemas.userOrganizationSchema,
	'activity of a profile': profileActivityResponseSchema,
	role: schemas.roleSchema,
	'permission of a role': rolePermissionSchema,
	tag: schemas.tagSchema,
	'tag type': schemas.tagTypeSchema,
	'task priority': schemas.taskPrioritySchema,
	'task size': schemas.taskSizeSchema,
	'task status': schemas.taskStatusSchema,
	'task version': schemas.taskVersionSchema
};

describe('an answer of a newer Gauzy', () => {
	it.each(Object.entries(answerSchemas))('is not refused for a new field: %s', (_name, schema) => {
		const result = schema.safeParse({ fieldOfANewerGauzy: true });
		const issues = result.error?.issues ?? [];
		const refusedFields = issues.filter((issue) => issue.code === 'unrecognized_keys');

		expect(refusedFields).toEqual([]);
	});
});
