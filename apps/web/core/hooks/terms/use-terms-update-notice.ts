'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';
import { useReactiveAccessTokenCookie } from '@/core/hooks/auth/use-reactive-access-token-cookie';
import { useUserQuery } from '@/core/hooks/queries/user-user.query';
import {
	ITermsToAccept,
	ITermsUpdate,
	concernsAccount,
	isPutOff,
	putOffKeyOf,
	termsApplyFrom
} from '@/core/lib/terms/terms-update';
import { queryKeys } from '@/core/query/keys';
import { termsService } from '@/core/services/client/api/terms/terms.service';

/** How long an answer is trusted before it is asked again. */
const TERMS_UPDATE_STALE_MS = 5 * 60 * 1000;

export interface TermsUpdateNoticeReading {
	/** The day the new Terms apply to this person unless they accept them earlier. */
	appliesFrom: Date;
	/** The API has on file that this person saw the notice. */
	isSeenOnFile: boolean;
	isAccepting: boolean;
	hasFailed: boolean;
	accept: () => void;
	/** Hides the notice in this browser for three days. Nothing is accepted. */
	putOff: () => void;
	reportSeen: () => void;
}

/** Reading or writing `window.localStorage` throws where the browser keeps no site data. */
function storedPutOff(key: string): string | null {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function storePutOff(key: string, chosenAt: Date): void {
	try {
		window.localStorage.setItem(key, chosenAt.toISOString());
	} catch {
		// The notice stays away for this visit only
	}
}

/**
 * The notice about the new Terms this deployment announces, or `null`: shown to a signed-in person whose account is
 * older than the new version, until they accept it, and not for three days after they put it off. It holds nothing
 * back: every page works the same with or without it.
 */
export function useTermsUpdateNotice(update: ITermsUpdate): TermsUpdateNoticeReading | null {
	const locale = useLocale();
	const queryClient = useQueryClient();
	const accessToken = useReactiveAccessTokenCookie();
	const { data: user } = useUserQuery();
	// One moment per visit to a page: "Later" chosen three days ago is weighed against it
	const [now, setNow] = useState(() => new Date());

	const userId = user?.id ?? null;
	const isSignedIn = Boolean(userId && accessToken);
	const enabled = isSignedIn && concernsAccount(update, user?.createdAt ?? null, now);
	const queryKey = useMemo(
		() => queryKeys.terms.update(userId, update.version, locale),
		[userId, update.version, locale]
	);
	const putOffKey = putOffKeyOf(userId ?? '', update.version);

	const { data: terms = null } = useQuery({
		queryKey,
		queryFn: ({ signal }) => termsService.pending(update.version, locale, signal),
		enabled,
		staleTime: TERMS_UPDATE_STALE_MS,
		retry: false,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false
	});

	const endNotice = useCallback(() => {
		queryClient.setQueryData<ITermsToAccept | null>(queryKey, null);
	}, [queryClient, queryKey]);

	const acceptance = useMutation({ mutationFn: termsService.accept, onSuccess: endNotice });
	const showing = useMutation({
		mutationFn: termsService.markSeen,
		onSuccess: (dates) => {
			queryClient.setQueryData<ITermsToAccept | null>(queryKey, (current) => current && { ...current, ...dates });
		}
	});
	const { mutate: sendAcceptance, isPending: isAccepting, isError: hasFailed } = acceptance;
	const { mutate: sendShowing } = showing;

	const accept = useCallback(() => {
		if (terms) sendAcceptance(terms);
	}, [terms, sendAcceptance]);

	const putOff = useCallback(() => {
		const chosenAt = new Date();
		storePutOff(putOffKey, chosenAt);
		setNow(chosenAt);
		endNotice();
	}, [putOffKey, endNotice]);

	const reportSeen = useCallback(() => {
		if (terms) sendShowing(terms);
	}, [terms, sendShowing]);

	if (!enabled || !terms || isPutOff(storedPutOff(putOffKey), now)) {
		return null;
	}
	return {
		appliesFrom: termsApplyFrom(terms, now),
		isSeenOnFile: terms.firstSeenAt !== null,
		isAccepting,
		hasFailed,
		accept,
		putOff,
		reportSeen
	};
}
