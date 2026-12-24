import { ACTIVE_USER_ID_COOKIE_NAME } from '@/core/constants/config/constants';

export const TEXT_SIZES = ['smaller', 'small', 'default', 'large', 'larger'] as const;

export type TextSize = (typeof TEXT_SIZES)[number];

export const DEFAULT_TEXT_SIZE: TextSize = 'default';

export const TEXT_SIZE_ATTRIBUTE = 'data-text-size';

/** The root font size each step sets. Tailwind's rem based text and spacing follow it; fixed pixel values do not. */
export const ROOT_FONT_SIZE_PERCENT: Readonly<Record<TextSize, number>> = {
	smaller: 87.5,
	small: 93.75,
	default: 100,
	large: 112.5,
	larger: 125
};

export const TEXT_SIZE_COOKIE_PREFIX = 'ui-text-size-';

export const TEXT_SIZE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

const COOKIE_NAME_SAFE_USER_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function isTextSize(value: unknown): value is TextSize {
	return TEXT_SIZES.some((size) => size === value);
}

export function parseTextSize(raw: string | null | undefined): TextSize {
	if (isTextSize(raw)) {
		return raw;
	}
	return DEFAULT_TEXT_SIZE;
}

/** One cookie per account, so a second person signing in on the same browser keeps their own size. */
export function textSizeCookieName(userId: string | null | undefined): string | null {
	if (!userId) {
		return null;
	}
	if (!COOKIE_NAME_SAFE_USER_ID.test(userId)) {
		return null;
	}
	return `${TEXT_SIZE_COOKIE_PREFIX}${userId}`;
}

export interface CookieReader {
	get(name: string): { value: string } | undefined;
}

/** What the server renders first: the size of the account named by the user id cookie, else the default. */
export function textSizeFromCookies(cookies: CookieReader): TextSize {
	const userId = cookies.get(ACTIVE_USER_ID_COOKIE_NAME)?.value;
	const name = textSizeCookieName(userId);
	if (!name) {
		return DEFAULT_TEXT_SIZE;
	}
	return parseTextSize(cookies.get(name)?.value);
}
