/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { TermsUpdateNoticeReading } from '@/core/hooks/terms/use-terms-update-notice';
import type { ITermsUpdate } from '@/core/lib/terms/terms-update';
import { TermsUpdateNotice } from './terms-update-notice';

const UPDATE: ITermsUpdate = {
	version: '9.0.0',
	publishedOn: '2027-01-01',
	changesUrl: 'https://example.com/what-changes'
};
const mockDeployment: { update: ITermsUpdate | null; termsLink: string } = { update: UPDATE, termsLink: '' };
const mockUseNotice = jest.fn<TermsUpdateNoticeReading | null, [ITermsUpdate]>();

jest.mock('next-intl', () => ({
	useLocale: () => 'en',
	useTranslations: () => (key: string, values?: Record<string, unknown>) =>
		values ? `${key}:${JSON.stringify(values)}` : key
}));
jest.mock('@/core/components/common/toast-orb', () => ({
	ToastOrb: () => null,
	orbToneColor: () => 'currentColor'
}));
jest.mock('@/core/constants/config/constants', () => {
	const constants = { ...jest.requireActual('@/core/constants/config/constants') };
	Object.defineProperty(constants, 'TERMS_UPDATE', { get: () => mockDeployment.update });
	Object.defineProperty(constants, 'TERMS_LINK', { get: () => mockDeployment.termsLink });
	return constants;
});
jest.mock('@/core/hooks/terms/use-terms-update-notice', () => ({
	useTermsUpdateNotice: (update: ITermsUpdate) => mockUseNotice(update)
}));

/** Stands in for the browser's report of how much of the title is on the screen. */
let reportVisible: (ratio: number) => void;
let observed: number;
/** What the browser finds at the place of the title: the title, or a dialog over it. */
let isUnderDialog: boolean;

class FakeIntersectionObserver {
	constructor(callback: (entries: { intersectionRatio: number }[]) => void) {
		reportVisible = (intersectionRatio) => callback([{ intersectionRatio }]);
	}
	observe() {
		observed += 1;
	}
	disconnect() {}
}

const accept = jest.fn();
const putOff = jest.fn();
const reportSeen = jest.fn();

function show(change: Partial<TermsUpdateNoticeReading> = {}) {
	mockUseNotice.mockReturnValue({
		appliesFrom: new Date('2027-02-09T00:00:00.000Z'),
		isSeenOnFile: false,
		isAccepting: false,
		hasFailed: false,
		accept,
		putOff,
		reportSeen,
		...change
	});
	return render(<TermsUpdateNotice />);
}

const linkNamed = (name: string) => screen.queryByText(name)?.closest('a')?.getAttribute('href') ?? null;

beforeEach(() => {
	jest.clearAllMocks();
	mockDeployment.update = UPDATE;
	mockDeployment.termsLink = 'https://example.com/terms';
	observed = 0;
	isUnderDialog = false;
	document.elementFromPoint = () => (isUnderDialog ? document.body : screen.getByText('termsUpdateNotice.TITLE'));
	global.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => jest.useRealTimers());

describe('TermsUpdateNotice', () => {
	it('shows nothing and asks nothing on a deployment that announces nothing', () => {
		mockDeployment.update = null;
		const { container } = show();

		expect(container.innerHTML).toBe('');
		expect(mockUseNotice).not.toHaveBeenCalled();
	});

	it('shows nothing to a person it does not concern', () => {
		mockUseNotice.mockReturnValue(null);
		const { container } = render(<TermsUpdateNotice />);

		expect(container.innerHTML).toBe('');
	});

	it('names the day the new Terms apply and links both pages', () => {
		show();

		expect(screen.getByText('termsUpdateNotice.TITLE')).toBeTruthy();
		expect(screen.getByText('termsUpdateNotice.IN_FORCE:{"date":"February 9, 2027"}')).toBeTruthy();
		expect(linkNamed('termsUpdateNotice.READ')).toBe('https://example.com/terms');
		expect(linkNamed('termsUpdateNotice.CHANGES')).toBe(UPDATE.changesUrl);
	});

	it('links only what changes on a deployment without a page for its Terms', () => {
		mockDeployment.termsLink = '';
		show();

		expect(linkNamed('termsUpdateNotice.READ')).toBeNull();
		expect(linkNamed('termsUpdateNotice.CHANGES')).toBe(UPDATE.changesUrl);
	});

	it('accepts, or leaves it for later', () => {
		show();
		fireEvent.click(screen.getByRole('button', { name: 'termsUpdateNotice.ACCEPT' }));
		expect(accept).toHaveBeenCalledTimes(1);
		expect(putOff).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole('button', { name: 'termsUpdateNotice.LATER' }));
		expect(putOff).toHaveBeenCalledTimes(1);
	});

	it('cannot be pressed twice while the acceptance is being recorded', () => {
		show({ isAccepting: true });
		const button = screen.getByRole('button', { name: 'termsUpdateNotice.ACCEPTING' });

		expect(button).toHaveProperty('disabled', true);
		expect(button.getAttribute('aria-busy')).toBe('true');
	});

	it('says that the acceptance was not recorded and keeps the button', () => {
		show({ hasFailed: true });

		expect(screen.getByText('termsUpdateNotice.ACCEPT_FAILED')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'termsUpdateNotice.ACCEPT' })).toHaveProperty('disabled', false);
	});

	it('counts as seen once the title is on the screen, not when it is only rendered', () => {
		show();
		expect(observed).toBe(1);
		reportVisible(0.2);
		expect(reportSeen).not.toHaveBeenCalled();

		reportVisible(1);
		expect(reportSeen).toHaveBeenCalledTimes(1);
	});

	it('waits until a dialog over the page is closed', () => {
		jest.useFakeTimers();
		isUnderDialog = true;
		show();
		reportVisible(1);
		jest.advanceTimersByTime(60_000);
		expect(reportSeen).not.toHaveBeenCalled();

		isUnderDialog = false;
		jest.advanceTimersByTime(60_000);
		expect(reportSeen).toHaveBeenCalledTimes(1);
	});

	it('stops waiting when the notice goes away', () => {
		jest.useFakeTimers();
		isUnderDialog = true;
		const { unmount } = show();
		reportVisible(1);
		unmount();
		isUnderDialog = false;
		jest.advanceTimersByTime(60_000);

		expect(reportSeen).not.toHaveBeenCalled();
	});

	it('is not reported again when it is on file', () => {
		show({ isSeenOnFile: true });

		expect(observed).toBe(0);
	});
});
