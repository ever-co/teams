import type { TUser } from '@/core/types/schemas/user/user.schema';
import { workspaceService } from './workspace.service';

jest.mock('@/core/lib/helpers/cookies', () => ({
	...jest.requireActual('@/core/lib/helpers/cookies'),
	getAccessTokenCookie: () => 'access-token'
}));

const marie = { id: 'marie', tenantId: 'inviter' } as TUser;

const WORKSPACE = {
	token: 'workspace-token',
	user: {
		id: 'marie',
		email: 'marie@example.com',
		name: 'Marie',
		lastTeamId: null,
		tenant: { id: 'inviter', name: 'Inviter' }
	},
	current_teams: []
};

const answerOf = (rest: object = {}) => ({
	data: {
		workspaces: [WORKSPACE],
		confirmed_email: 'marie@example.com',
		show_popup: false,
		total_workspaces: 1,
		...rest
	}
});

describe('workspaceService.getUserWorkspaceList', () => {
	afterEach(() => jest.restoreAllMocks());

	it('says that the list waits for the address, and whether an e-mail can be sent', async () => {
		const flags = { awaitsAddressConfirmation: true, canSendConfirmationLink: true };
		jest.spyOn(workspaceService, 'get').mockResolvedValue(answerOf(flags) as never);

		const list = await workspaceService.getUserWorkspaceList(marie);

		expect(list.workspaces).toHaveLength(1);
		expect(list.addressConfirmation).toEqual({ isAwaited: true, canSendLink: true });
	});

	it('lists the workspaces of a person without a picture', async () => {
		const withoutPicture = { ...WORKSPACE, user: { ...WORKSPACE.user, imageUrl: null } };
		jest.spyOn(workspaceService, 'get').mockResolvedValue(answerOf({ workspaces: [withoutPicture] }) as never);

		const list = await workspaceService.getUserWorkspaceList(marie);

		expect(list.workspaces).toHaveLength(1);
	});

	it('takes the list of a confirmed person, or of an older Gauzy, as complete', async () => {
		jest.spyOn(workspaceService, 'get').mockResolvedValue(answerOf() as never);

		const list = await workspaceService.getUserWorkspaceList(marie);

		expect(list.addressConfirmation).toEqual({ isAwaited: false, canSendLink: false });
	});
});
