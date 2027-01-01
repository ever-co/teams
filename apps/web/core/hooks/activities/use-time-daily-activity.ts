'use client';

import { useAtomValue } from 'jotai';
import moment from 'moment';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { activityTypeState } from '@/core/stores/timer/activity-type';
import { useMyRolePermissionsQuery } from '@/core/hooks/roles/use-my-role-permissions-query';

import { activityService } from '@/core/services/client/api/activities';
import { useAuthenticateUser } from '../auth';
import { queryKeys } from '@/core/query/keys';
import type { TActivityFilter, TDailyActivity } from '@/core/types/schemas';

const NO_ACTIVITIES: TDailyActivity[] = [];

export type TDailyActivityMember = Pick<NonNullable<TActivityFilter['member']>, 'employeeId'>;

/**
 * Today's apps (type `APP`) or visited sites of one employee.
 *
 * @param cardMember - The member whose card shows the rows. Several cards can be open at once, so they cannot share
 * the page-wide filter. Without it, the member of that filter is read (profile page), or else the viewer.
 */
export function useTimeDailyActivity(type?: string, cardMember?: TDailyActivityMember | null) {
	const { user } = useAuthenticateUser();
	const { myPermissions, isLoading: isLoadingPermissions } = useMyRolePermissionsQuery();
	const activityFilter = useAtomValue(activityTypeState);

	// State to track current title filter for dynamic queries
	const [currentTitle, setCurrentTitle] = useState<string | undefined>(undefined);

	const member = cardMember ?? activityFilter.member;
	const employeeId = member ? member.employeeId : user?.employee?.id;
	const isOwnActivity = employeeId === user?.employee?.id;
	const baseParams = useMemo(() => {
		if (!user?.tenantId || !user?.employee?.organizationId || !employeeId) return null;

		const todayStart = moment().startOf('day').toDate();
		const todayEnd = moment().endOf('day').toDate();

		return {
			employeeId,
			todayEnd,
			todayStart,
			type
		};
	}, [user?.tenantId, user?.employee?.organizationId, employeeId, type]);

	const isEnabled = !!baseParams && (isOwnActivity || myPermissions.includes('CHANGE_SELECTED_EMPLOYEE'));
	// Until the permissions are read, another member's activity is unknown, not empty
	const isWaitingForPermissions = !!baseParams && !isOwnActivity && isLoadingPermissions;

	// React Query for daily activities data with dynamic title
	const dailyActivitiesQuery = useQuery({
		queryKey: queryKeys.activities.daily({
			employeeId: baseParams?.employeeId,
			todayStart: baseParams?.todayStart?.toISOString(),
			todayEnd: baseParams?.todayEnd?.toISOString(),
			type: baseParams?.type,
			currentTitle
		}),
		queryFn: async () => {
			if (!baseParams || !isEnabled) return [];
			const response = await activityService.getDailyActivities({
				...baseParams,
				title: currentTitle
			});
			// Gauzy can fall back to the viewer's own rows when the requested employee is unavailable.
			return response.filter((activity) => activity.employeeId === baseParams.employeeId);
		},
		enabled: isEnabled,
		staleTime: 1000 * 60 * 5, // 5 minutes to prevent recalculation on tab switch
		gcTime: 1000 * 60 * 30, // Increased to 30 minutes for better caching
		refetchOnWindowFocus: false, // Disable aggressive refetching
		refetchOnReconnect: false // Disable aggressive refetching
	});

	// Read the selected employee's query directly. Disabled queries can still hold cached data.
	const activities = isEnabled && dailyActivitiesQuery.data ? dailyActivitiesQuery.data : NO_ACTIVITIES;
	const getVisitedApps = useCallback(
		(title?: string) => {
			if (isEnabled) setCurrentTitle(title);
		},
		[isEnabled]
	);

	// Auto-fetch on mount and dependency changes (without title initially)
	useEffect(() => {
		getVisitedApps();
	}, [getVisitedApps]);

	return {
		visitedApps: type === 'APP' ? activities : NO_ACTIVITIES,
		visitedSites: type !== 'APP' ? activities : NO_ACTIVITIES,
		getVisitedApps,
		loading: dailyActivitiesQuery.isLoading || isWaitingForPermissions,
		isError: dailyActivitiesQuery.isError,
		refetch: dailyActivitiesQuery.refetch
	};
}
