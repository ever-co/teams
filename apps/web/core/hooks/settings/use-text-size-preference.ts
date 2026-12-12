'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useUserQuery } from '@/core/hooks/queries/user-user.query';
import { getTextSizeCookie, setTextSizeCookie } from '@/core/lib/helpers/cookies';
import { DEFAULT_TEXT_SIZE, type TextSize } from '@/core/lib/utils/text-size';
import {
	publishTextSize,
	readPublishedTextSize,
	readRootTextSize,
	subscribeToTextSize
} from '@/core/lib/utils/text-size-store';

function readTextSizeOnClient(): TextSize {
	const published = readPublishedTextSize();
	if (published) {
		return published;
	}
	return readRootTextSize();
}

function readDefaultTextSize(): TextSize {
	return DEFAULT_TEXT_SIZE;
}

/** The size <html> carries: this tab's own once it chose or loaded one, until then the one the server rendered. */
export function useAppliedTextSize(serverTextSize: TextSize): TextSize {
	const readOnClient = useCallback(() => readPublishedTextSize() ?? serverTextSize, [serverTextSize]);
	const readOnServer = useCallback(() => serverTextSize, [serverTextSize]);
	return useSyncExternalStore(subscribeToTextSize, readOnClient, readOnServer);
}

/**
 * A sign-in that loaded no page left the size the server rendered for nobody: the signed-in account's own replaces it,
 * and an account that never chose one starts from the default.
 */
export function useStoredTextSizeSync(): void {
	const { data: user } = useUserQuery();
	const userId = user?.id;

	useEffect(() => {
		if (!userId) {
			return;
		}
		const stored = getTextSizeCookie(userId);
		publishTextSize(stored ?? DEFAULT_TEXT_SIZE);
	}, [userId]);
}

export function useTextSizePreference() {
	const { data: user, isError, refetch } = useUserQuery();
	const userId = user?.id;
	const textSize = useSyncExternalStore(subscribeToTextSize, readTextSizeOnClient, readDefaultTextSize);
	const isReady = Boolean(userId);
	const hasFailed = isError && !isReady;

	const changeTextSize = useCallback(
		(size: TextSize) => {
			publishTextSize(size);
			return setTextSizeCookie(userId, size);
		},
		[userId]
	);

	const retry = useCallback(() => {
		void refetch();
	}, [refetch]);

	return { textSize, isReady, hasFailed, retry, changeTextSize };
}
