/** @jest-environment jsdom */

import { TEXT_SIZE_COOKIE_MAX_AGE_SECONDS, textSizeCookieName } from '@/core/lib/utils/text-size';
import { removeAuthCookies, getTextSizeCookie, setTextSizeCookie } from './index';

const USER_ID = '44444444-4444-4444-8444-111111111111';
const OTHER_USER_ID = '44444444-4444-4444-8444-222222222222';

function clearCookies() {
	for (const entry of document.cookie.split(';')) {
		const name = entry.split('=')[0]?.trim();
		if (name) {
			document.cookie = `${name}=; Max-Age=0; Path=/`;
		}
	}
}

beforeEach(clearCookies);

describe('the text size cookie of an account (#3758)', () => {
	it('reads nothing before the account chose a size', () => {
		expect(getTextSizeCookie(USER_ID)).toBeNull();
	});

	it('remembers the size an account chose', () => {
		const isKept = setTextSizeCookie(USER_ID, 'large');

		expect(isKept).toBe(true);
		expect(getTextSizeCookie(USER_ID)).toBe('large');
	});

	it('keeps one size per account in the same browser', () => {
		setTextSizeCookie(USER_ID, 'larger');
		setTextSizeCookie(OTHER_USER_ID, 'smaller');

		expect(getTextSizeCookie(USER_ID)).toBe('larger');
		expect(getTextSizeCookie(OTHER_USER_ID)).toBe('smaller');
	});

	it('replaces the previous choice of the same account', () => {
		setTextSizeCookie(USER_ID, 'large');
		setTextSizeCookie(USER_ID, 'small');

		expect(getTextSizeCookie(USER_ID)).toBe('small');
	});

	it('reads nothing from a value no step carries', () => {
		document.cookie = `${textSizeCookieName(USER_ID)}=enormous; Path=/`;

		expect(getTextSizeCookie(USER_ID)).toBeNull();
	});

	it('writes nothing without an account', () => {
		expect(setTextSizeCookie(undefined, 'large')).toBe(false);
		expect(document.cookie).toBe('');
	});

	it('expires after a year, so a reload and a new browser session still find it', () => {
		const setCookieSpy = jest.spyOn(document, 'cookie', 'set');

		setTextSizeCookie(USER_ID, 'large');

		const written = setCookieSpy.mock.calls.map(([line]) => line).join('\n');
		expect(written).toContain(`Max-Age=${TEXT_SIZE_COOKIE_MAX_AGE_SECONDS}`);
		setCookieSpy.mockRestore();
	});

	it('survives a sign-out, which removes the auth cookies only', () => {
		setTextSizeCookie(USER_ID, 'larger');

		removeAuthCookies();

		expect(getTextSizeCookie(USER_ID)).toBe('larger');
	});
});
