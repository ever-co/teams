'use client';

import { RefObject, useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { NOTICE_QUIET_ACTION, Notice } from '@/core/components/common/notice';
import { Button } from '@/core/components/duplicated-components/_button';
import { FileText, Spinner } from '@/core/components/icons';
import { TERMS_LINK, TERMS_UPDATE } from '@/core/constants/config/constants';
import { TermsUpdateNoticeReading, useTermsUpdateNotice } from '@/core/hooks/terms/use-terms-update-notice';
import { cn } from '@/core/lib/helpers';
import { ITermsUpdate } from '@/core/lib/terms/terms-update';
import { dateFormatOf } from '@/core/lib/utils/workspace-formats';

/** How much of the title must be on the screen before the notice counts as seen. */
const SEEN_RATIO = 0.9;

/** How long a title under an open dialog waits before it is looked at again. */
const LOOK_AGAIN_MS = 1000;

/** A dialog over the page hides the title from the person and not from the observer. */
function isCovered(element: HTMLElement): boolean {
	const { left, top, width, height } = element.getBoundingClientRect();
	const onTop = document.elementFromPoint(left + width / 2, top + height / 2);
	return !element.contains(onTop);
}

/**
 * Reports the notice once its title is on the screen: the new Terms apply to the person some time after they first saw
 * it. A tab in the background does not count, because the browser reports nothing for it, and neither does a title under
 * an open dialog, which is looked at again.
 */
function useReportSeen(
	titleRef: RefObject<HTMLElement | null>,
	{ isSeenOnFile, reportSeen }: Pick<TermsUpdateNoticeReading, 'isSeenOnFile' | 'reportSeen'>
) {
	useEffect(() => {
		const title = titleRef.current;
		if (!title || isSeenOnFile) return;
		let nextLook: ReturnType<typeof setTimeout> | undefined;
		const reportUnlessCovered = () => {
			if (isCovered(title)) {
				nextLook = setTimeout(reportUnlessCovered, LOOK_AGAIN_MS);
				return;
			}
			observer.disconnect();
			reportSeen();
		};
		const observer = new IntersectionObserver(
			(entries) => {
				clearTimeout(nextLook);
				const isOnScreen = entries.some((entry) => entry.intersectionRatio >= SEEN_RATIO);
				if (isOnScreen) reportUnlessCovered();
			},
			{ threshold: SEEN_RATIO }
		);
		observer.observe(title);
		return () => {
			clearTimeout(nextLook);
			observer.disconnect();
		};
	}, [titleRef, isSeenOnFile, reportSeen]);
}

function NoticeLink({ href, label }: Readonly<{ href: string; label: string }>) {
	const t = useTranslations();
	return (
		<a href={href} target="_blank" rel="noopener noreferrer" className={NOTICE_QUIET_ACTION}>
			{label}
			<span className="sr-only"> ({t('termsUpdateNotice.OPENS_IN_NEW_TAB')})</span>
		</a>
	);
}

type NoticeContentProps = Readonly<{
	update: ITermsUpdate;
	reading: TermsUpdateNoticeReading;
	className?: string;
}>;

function TermsUpdateNoticeContent({ update, reading, className }: NoticeContentProps) {
	const t = useTranslations();
	const locale = useLocale();
	const titleRef = useRef<HTMLSpanElement>(null);
	useReportSeen(titleRef, reading);

	const { appliesFrom, isAccepting, hasFailed, accept, putOff } = reading;
	// A calendar day of the Terms, the same one in every time zone
	const date = dateFormatOf(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(appliesFrom);
	const acceptLabel = isAccepting ? t('termsUpdateNotice.ACCEPTING') : t('termsUpdateNotice.ACCEPT');

	const description = (
		<>
			<p>{t('termsUpdateNotice.IN_FORCE', { date })}</p>
			{hasFailed && <p className="mt-1 text-destructive">{t('termsUpdateNotice.ACCEPT_FAILED')}</p>}
			<p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
				{TERMS_LINK && <NoticeLink href={TERMS_LINK} label={t('termsUpdateNotice.READ')} />}
				<NoticeLink href={update.changesUrl} label={t('termsUpdateNotice.CHANGES')} />
			</p>
		</>
	);
	const actions = (
		<span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
			<button type="button" onClick={putOff} disabled={isAccepting} className={NOTICE_QUIET_ACTION}>
				{t('termsUpdateNotice.LATER')}
			</button>
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={accept}
				disabled={isAccepting}
				aria-busy={isAccepting}
				className="min-w-0 max-w-full"
			>
				{isAccepting && <Spinner aria-hidden="true" className="size-3.5 animate-spin text-muted-foreground" />}
				<span className="truncate">{acceptLabel}</span>
			</Button>
		</span>
	);

	return (
		<Notice
			tone="neutral"
			glyph={<FileText />}
			title={<span ref={titleRef}>{t('termsUpdateNotice.TITLE')}</span>}
			description={description}
			actions={actions}
			className={cn('w-full', className)}
		/>
	);
}

function AnnouncedTermsUpdate({ update, className }: Readonly<{ update: ITermsUpdate; className?: string }>) {
	const reading = useTermsUpdateNotice(update);
	if (!reading) {
		return null;
	}
	return <TermsUpdateNoticeContent update={update} reading={reading} className={className} />;
}

/**
 * Tells a signed-in person once that the Terms of this service have changed, with a button to accept them now. It sits
 * in the page's flow and blocks nothing. A deployment that announces nothing asks the API nothing.
 */
export function TermsUpdateNotice({ className }: Readonly<{ className?: string }>) {
	if (!TERMS_UPDATE) {
		return null;
	}
	return <AnnouncedTermsUpdate update={TERMS_UPDATE} className={className} />;
}
