'use client';

import { useId } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { SegmentedChoice } from '@/core/components/common/segmented-choice';
import { Button } from '@/core/components/duplicated-components/_button';
import { SETTINGS_SKELETON_BAR, SettingsRow } from '@/core/components/settings/kit/settings-page';
import { useTextSizePreference } from '@/core/hooks/settings/use-text-size-preference';
import { cn } from '@/core/lib/helpers';
import { TEXT_SIZES, type TextSize } from '@/core/lib/utils/text-size';

const LABEL_KEYS = {
	smaller: 'settings.preferences.TEXT_SIZE_SMALLER',
	small: 'settings.preferences.TEXT_SIZE_SMALL',
	default: 'settings.preferences.TEXT_SIZE_DEFAULT',
	large: 'settings.preferences.TEXT_SIZE_LARGE',
	larger: 'settings.preferences.TEXT_SIZE_LARGER'
} as const;

/** Inline, so the build step that turns stylesheet text sizes into rem leaves them alone: the glyphs must show the steps. */
const GLYPH_FONT_SIZE_PX = {
	smaller: 10,
	small: 12,
	default: 14,
	large: 16,
	larger: 19
} as const;

const GLYPH_CELL_WIDTH = 'w-[40px]';
const TRACK_WIDTH = 'w-[208px]';

function TextSizeGlyph({ size }: Readonly<{ size: TextSize }>) {
	return (
		<span
			aria-hidden="true"
			style={{ fontSize: GLYPH_FONT_SIZE_PX[size] }}
			className={cn('flex justify-center leading-none font-medium', GLYPH_CELL_WIDTH)}
		>
			A
		</span>
	);
}

export function TextSizeTrackSkeleton() {
	return (
		<span aria-hidden="true" className={cn('h-10 animate-pulse rounded-lg bg-foreground/[0.05]', TRACK_WIDTH)} />
	);
}

function TextSizeLabelSkeleton() {
	return <span aria-hidden="true" className={cn(SETTINGS_SKELETON_BAR, 'inline-block h-2.5 w-16')} />;
}

export function TextSizeSkeletonRow() {
	return (
		<SettingsRow label={<TextSizeLabelSkeleton />}>
			<TextSizeTrackSkeleton />
		</SettingsRow>
	);
}

export function TextSizeRow() {
	const t = useTranslations();
	const name = useId();
	const { textSize, isReady, hasFailed, retry, changeTextSize } = useTextSizePreference();
	const currentName = t(LABEL_KEYS[textSize]);

	const options = TEXT_SIZES.map((size) => ({
		value: size,
		label: <TextSizeGlyph size={size} />,
		ariaLabel: t(LABEL_KEYS[size])
	}));

	const onPick = (size: TextSize) => {
		const isKept = changeTextSize(size);
		if (isKept) {
			return;
		}
		toast.error(t('settings.preferences.TEXT_SIZE_SAVE_FAILED'));
	};

	let control = (
		<SegmentedChoice
			name={name}
			legend={t('settings.preferences.SECTION_TEXT_SIZE')}
			options={options}
			value={textSize}
			onChange={onPick}
			isLegendHidden
		/>
	);
	if (!isReady) {
		control = <TextSizeTrackSkeleton />;
	}
	if (hasFailed) {
		control = (
			<span role="alert" className="flex items-center gap-2 text-xs text-destructive-ink">
				{t('settings.preferences.TEXT_SIZE_LOAD_FAILED')}
				<Button type="button" variant="outline" size="sm" onClick={retry}>
					{t('notifications.RETRY')}
				</Button>
			</span>
		);
	}

	let label = <span aria-live="polite">{currentName}</span>;
	if (!isReady && !hasFailed) {
		label = <TextSizeLabelSkeleton />;
	}

	return <SettingsRow label={label}>{control}</SettingsRow>;
}
