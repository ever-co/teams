import type { Page } from '../../fixtures';

/** Leave action and rendering timers running while isolating a request initiated by a click. */
export async function disableMinutePolling(page: Page) {
	await page.addInitScript(() => {
		const browser: Window = window;
		const schedule = browser.setInterval.bind(browser);
		browser.setInterval = (callback, delay, ...args) =>
			schedule(delay === 60_000 ? () => {} : callback, delay, ...args);
	});
}
