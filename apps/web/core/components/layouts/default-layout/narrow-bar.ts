/**
 * Bar widths are in rem, so they follow the text size. The phone controls (sidebar button, timer, search, What's new,
 * inbox, account) need 21.5rem, a 375px phone at the default size. Under it the controls close up; under 18.6rem
 * What's new and the breadcrumb step aside (all that is left of a breadcrumb there is a clipped fragment) and under
 * 16.3rem the inbox too, so the account never leaves the screen and the sidebar button never lands on the timer.
 */
export const NARROW_BAR_GAP = '@max-[21.43rem]/bar:gap-1';
export const WHATS_NEW_NARROW_BAR = '@max-[18.6rem]/bar:hidden';
export const INBOX_NARROW_BAR = '@max-[16.3rem]/bar:hidden';
export const BREADCRUMB_NARROW_BAR = '@max-[18.6rem]/bar:hidden';
