import type { TeamDataWithMembers } from '@/lib/db/schema';

/** The role in the team decides, as it does on the server: `users.role` stays `owner` for everyone who signed up. */
export function ownsTeam(team: TeamDataWithMembers | null | undefined, userId: number | undefined): boolean {
	const membership = team?.teamMembers.find((member) => member.user.id === userId);

	return membership?.role === 'owner';
}

/** Whether the person is known not to own the team. While the team or the account is still loading, nobody knows. */
export function isKnownNonOwner(
	team: TeamDataWithMembers | null | undefined,
	user: { id: number } | null | undefined
): boolean {
	const isLoaded = team !== undefined && user !== undefined;

	return isLoaded && !ownsTeam(team, user?.id);
}
