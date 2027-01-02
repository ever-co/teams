import { ILanguageItemList } from '@/core/types/interfaces/common/language';
import { PaginationResponse } from '@/core/types/interfaces/common/data-response';
import { serverFetch } from '../fetch';

type LanguageListQuery = { is_system: boolean; tenantId: string };

/** GET /languages for a tenant; `is_system` selects the built-in list or the tenant's own. */
export const getLanguageListRequest = ({ is_system, tenantId }: LanguageListQuery, bearer_token: string) =>
	serverFetch<PaginationResponse<ILanguageItemList>>({
		method: 'GET',
		path: `/languages?is_system=${is_system}`,
		tenantId,
		bearer_token
	});
