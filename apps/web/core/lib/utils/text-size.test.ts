import { ACTIVE_USER_ID_COOKIE_NAME } from '@/core/constants/config/constants';
import {
	DEFAULT_TEXT_SIZE,
	ROOT_FONT_SIZE_PERCENT,
	TEXT_SIZES,
	isTextSize,
	parseTextSize,
	textSizeCookieName,
	textSizeFromCookies,
	type CookieReader
} from './text-size';

const USER_ID = '44444444-4444-4444-8444-111111111111';

function jarOf(entries: Record<string, string>): CookieReader {
	return {
		get(name) {
			const value = entries[name];
			if (value === undefined) {
				return undefined;
			}
			return { value };
		}
	};
}

describe('the text size steps (#3758)', () => {
	it('lists the five steps from the smallest to the largest', () => {
		expect(TEXT_SIZES).toEqual(['smaller', 'small', 'default', 'large', 'larger']);
	});

	it('maps each step to a root font size, 100% for the default', () => {
		expect(ROOT_FONT_SIZE_PERCENT).toEqual({
			smaller: 87.5,
			small: 93.75,
			default: 100,
			large: 112.5,
			larger: 125
		});
	});

	it('grows with every step', () => {
		const percents = TEXT_SIZES.map((size) => ROOT_FONT_SIZE_PERCENT[size]);
		const sorted = [...percents].sort((first, second) => first - second);
		expect(percents).toEqual(sorted);
		expect(new Set(percents).size).toBe(TEXT_SIZES.length);
	});
});

describe('isTextSize and parseTextSize', () => {
	it.each(TEXT_SIZES)('accepts %s', (size) => {
		expect(isTextSize(size)).toBe(true);
		expect(parseTextSize(size)).toBe(size);
	});

	it.each([['huge'], ['LARGE'], [' large'], ['125%'], ['']])('falls back to the default for %p', (raw) => {
		expect(isTextSize(raw)).toBe(false);
		expect(parseTextSize(raw)).toBe(DEFAULT_TEXT_SIZE);
	});

	it('falls back to the default when nothing is stored', () => {
		expect(parseTextSize(undefined)).toBe(DEFAULT_TEXT_SIZE);
		expect(parseTextSize(null)).toBe(DEFAULT_TEXT_SIZE);
	});
});

describe('textSizeCookieName', () => {
	it('names one cookie per account', () => {
		expect(textSizeCookieName(USER_ID)).toBe(`ui-text-size-${USER_ID}`);
	});

	it('gives no name without an account', () => {
		expect(textSizeCookieName(undefined)).toBeNull();
		expect(textSizeCookieName(null)).toBeNull();
		expect(textSizeCookieName('')).toBeNull();
	});

	it('refuses an id that could not sit in a cookie name', () => {
		expect(textSizeCookieName('a b')).toBeNull();
		expect(textSizeCookieName('a;b=c')).toBeNull();
		expect(textSizeCookieName('x'.repeat(65))).toBeNull();
	});
});

describe('textSizeFromCookies, what the server renders first', () => {
	it('reads the size of the account named by the user id cookie', () => {
		const jar = jarOf({ [ACTIVE_USER_ID_COOKIE_NAME]: USER_ID, [`ui-text-size-${USER_ID}`]: 'larger' });
		expect(textSizeFromCookies(jar)).toBe('larger');
	});

	it('does not read the size of another account', () => {
		const jar = jarOf({
			[ACTIVE_USER_ID_COOKIE_NAME]: USER_ID,
			'ui-text-size-44444444-4444-4444-8444-222222222222': 'larger'
		});
		expect(textSizeFromCookies(jar)).toBe(DEFAULT_TEXT_SIZE);
	});

	it('uses the default when nobody is signed in', () => {
		const jar = jarOf({ [`ui-text-size-${USER_ID}`]: 'larger' });
		expect(textSizeFromCookies(jar)).toBe(DEFAULT_TEXT_SIZE);
	});

	it('uses the default for a value no step carries', () => {
		const jar = jarOf({ [ACTIVE_USER_ID_COOKIE_NAME]: USER_ID, [`ui-text-size-${USER_ID}`]: 'enormous' });
		expect(textSizeFromCookies(jar)).toBe(DEFAULT_TEXT_SIZE);
	});

	it('uses the default when the account has chosen nothing yet', () => {
		const jar = jarOf({ [ACTIVE_USER_ID_COOKIE_NAME]: USER_ID });
		expect(textSizeFromCookies(jar)).toBe(DEFAULT_TEXT_SIZE);
	});
});
