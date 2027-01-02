'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { taskTimesheetState } from '@/core/stores/tasks/task-timesheet';
import { activityService } from '@/core/services/client/api/activities';
import { getOrganizationIdCookie } from '@/core/lib/helpers/cookies';
import { useMyRolePermissionsQuery } from '@/core/hooks/roles/use-my-role-permissions-query';
import { useAuthenticateUser } from '../auth';
import { useUserProfilePage } from '../users';
import { queryKeys } from '@/core/query/keys';

export function useTaskTimeSheets(id: string) {
	const { user } = useAuthenticateUser();
	const { myPermissions, isLoaded: arePermissionsLoaded } = useMyRolePermissionsQuery();
	const [taskTimesheets, setTaskTimesheets] = useAtom(taskTimesheetState);
	const profile = useUserProfilePage();

	// Memoized parameters for React Query to prevent infinite loops
	const tenantId = useMemo(() => user?.tenantId ?? '', [user?.tenantId]);
	const organizationId = user?.employee?.organizationId || getOrganizationIdCookie() || '';
	const callerId = user?.id ?? user?.employee?.id ?? null;
	const roleKey = user?.roleId ?? user?.role?.name ?? null;
	const permissionScope = arePermissionsLoaded
		? myPermissions.includes('CHANGE_SELECTED_EMPLOYEE')
			? 'all'
			: 'own'
		: 'pending';

	// Every role asks: the API answers with the entries the caller may see (their own, or everyone's)
	const isEnabled = useMemo(() => {
		return !!(tenantId && organizationId && id);
	}, [tenantId, organizationId, id]);
	// React Query for task activities with proper enabled condition
	const { data: activitiesData, isLoading } = useQuery({
		queryKey: queryKeys.activities.byTaskByScope(tenantId, organizationId, id, callerId, roleKey, permissionScope),
		queryFn: () =>
			activityService.getActivities({
				taskId: id
			}),
		enabled: isEnabled,
		staleTime: 1000 * 60 * 5, // 5 minutes - activities change frequently
		refetchOnWindowFocus: false
	});

	// Synchronize React Query data with Jotai store for backward compatibility
	useEffect(() => {
		if (activitiesData) {
			// Type assertion needed due to slight differences between TActivity and IActivity
			setTaskTimesheets(activitiesData as any);
		} else {
			setTaskTimesheets([]);
		}
	}, [activitiesData]); // Only depend on data, not setter

	// Legacy function kept for backward compatibility - now uses React Query data
	const getTaskTimesheets = useCallback(() => {
		// React Query handles this automatically - this function is kept for backward compatibility
		// Data is already available in activitiesData and synchronized with taskTimesheets
		return activitiesData || [];
	}, [activitiesData]);

	return {
		// Data from React Query (preferred) with fallback to Jotai for backward compatibility
		taskTimesheets: activitiesData || taskTimesheets,

		// Legacy function kept for backward compatibility
		getTaskTimesheets,

		// Loading state from React Query
		loading: isLoading,

		// Legacy compatibility
		loadTaskStatsIObserverRef: profile.loadTaskStatsIObserverRef
	};
}
