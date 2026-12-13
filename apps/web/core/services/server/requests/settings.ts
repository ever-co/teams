import { serverFetch } from '../fetch';

type UserUpdate<TUser> = { data: TUser; id: string; tenantId: string };

/** PUT /user/:id with a partial user (avatar, time zone, preferred language, ...). */
export const updateUserAvatarRequest = <TUser>({ data, id, tenantId }: UserUpdate<TUser>, bearer_token: string) =>
	serverFetch({
		method: 'PUT',
		path: `/user/${id}`,
		body: data,
		tenantId,
		bearer_token
	});
