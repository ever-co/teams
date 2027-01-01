import type { TOrganizationProject } from '@/core/types/schemas';
import {
	budgetFromInput,
	buildProjectRequest,
	draftFromProject,
	draftInWorkspaceCurrency,
	emptyProjectDraft,
	endDateAfterNewStart,
	validateProjectDraft
} from './project-composer';

describe("the currency of a new project's budget (#5087)", () => {
	const today = new Date(2026, 10, 12);
	const emptyDraft = emptyProjectDraft('team-a', today);

	it("is the workspace's until the person picks one, and is saved with the project", () => {
		const draft = draftInWorkspaceCurrency(emptyDraft, 'EUR');
		const request = buildProjectRequest({ ...draft, name: 'Website' }, { teams: [], tags: [] });

		expect(emptyDraft.currency).toBeNull();
		expect(draft.currency).toBe('EUR');
		expect(request.currency).toBe('EUR');
	});

	it('is the one the person picked, whatever the workspace offers', () => {
		const pickedDraft = { ...emptyDraft, currency: 'USD' };

		expect(draftInWorkspaceCurrency(pickedDraft, 'EUR')).toBe(pickedDraft);
	});

	it('stays unset while the workspace has no currency to offer', () => {
		const draft = draftInWorkspaceCurrency(emptyDraft, null);
		const request = buildProjectRequest({ ...draft, name: 'Website' }, { teams: [], tags: [] });

		expect(draft.currency).toBeNull();
		expect(request.currency).toBeUndefined();
	});
});

describe('the budget of a saved project', () => {
	const context = { teams: [], tags: [] };
	const withBudget = { id: 'p1', name: 'Website', budget: 80 } as unknown as TOrganizationProject;

	it('is sent as 0 once cleared, because the API keeps a budget the request leaves out', () => {
		const draft = { ...draftFromProject(withBudget, 'team-a'), budget: null };

		expect(buildProjectRequest(draft, { ...context, base: withBudget }).budget).toBe(0);
	});

	it('is sent as it is when it was not cleared', () => {
		const draft = draftFromProject(withBudget, 'team-a');

		expect(buildProjectRequest(draft, { ...context, base: withBudget }).budget).toBe(80);
		expect(buildProjectRequest({ ...draft, budget: 120 }, { ...context, base: withBudget }).budget).toBe(120);
	});

	it.each([undefined, null, 0])('stays out of the request when the project had none (%s)', (budget) => {
		const withoutBudget = { ...withBudget, budget } as unknown as TOrganizationProject;
		const draft = draftFromProject(withoutBudget, 'team-a');

		expect(buildProjectRequest(draft, { ...context, base: withoutBudget }).budget).toBeUndefined();
	});

	it('stays out of the request for a new project without one', () => {
		const draft = { ...emptyProjectDraft('team-a', new Date(2026, 10, 12)), name: 'Website' };

		expect(buildProjectRequest(draft, context).budget).toBeUndefined();
	});
});

describe("the days of a project's start and end", () => {
	// The form opens with the current time in both dates; a day picked in the calendar is its midnight
	const now = new Date(2027, 0, 1, 15, 42);
	const emptyDraft = { ...emptyProjectDraft('team-a', now), name: 'Website' };
	const datesErrorOf = (dates: { startDate?: Date; endDate?: Date }) =>
		validateProjectDraft({ ...emptyDraft, ...dates }, true).dates;

	it('accepts a project that starts today and ends tomorrow', () => {
		expect(datesErrorOf({ endDate: new Date(2027, 0, 2) })).toBeUndefined();
	});

	it('refuses an end on the day of the start, or before it', () => {
		const error = 'pages.projects.basicInformationForm.errors.endDateAfterStart';

		expect(datesErrorOf({ startDate: new Date(2027, 0, 1), endDate: now })).toBe(error);
		expect(datesErrorOf({ endDate: new Date(2026, 11, 31) })).toBe(error);
	});

	it('moves the end when the new start is on its day, whatever its time', () => {
		const startDate = new Date(2027, 0, 8);
		const endDate = endDateAfterNewStart(startDate, emptyDraft.endDate);

		expect(endDate).toEqual(new Date(2027, 1, 8));
		expect(datesErrorOf({ startDate, endDate })).toBeUndefined();
	});

	it('keeps the end when the new start is on an earlier day', () => {
		expect(endDateAfterNewStart(new Date(2027, 0, 7), emptyDraft.endDate)).toBe(emptyDraft.endDate);
		expect(endDateAfterNewStart(now, new Date(2027, 0, 2))).toEqual(new Date(2027, 0, 2));
	});
});

describe('editing a project budget', () => {
	const base = { id: 'p1', name: 'Website', budget: 80 } as unknown as TOrganizationProject;

	it('distinguishes replacing the selection with invalid text from deleting it', () => {
		expect(budgetFromInput('', false, 'insertText')).toBeUndefined();
		expect(budgetFromInput('', false, 'insertFromPaste')).toBeUndefined();
		expect(budgetFromInput('', false, 'deleteContentBackward')).toBeNull();
	});

	it.each([
		['-1', false, 80],
		['-0', false, 80],
		['-0.5', false, 80],
		['abc', true, 80],
		['0x10', false, 80],
		['1e', true, 80],
		['1e2', false, 100],
		['.5', false, 0.5],
		['0.05', false, 0.05],
		['1e400', false, 80],
		['1e-400', false, 80],
		['0e-400', false, 0],
		[' ', false, 80],
		['', true, 80],
		['', false, 0],
		['0', false, 0],
		['12.5', false, 12.5]
	] as const)('sends the right amount for "%s" with bad input %s', (raw, badInput, expected) => {
		const draft = draftFromProject(base, 'team-a');
		const next = budgetFromInput(raw, badInput);
		if (next !== undefined) {
			draft.budget = next;
		}
		const request = buildProjectRequest(draft, { base, teams: [], tags: [] });
		expect(request.budget).toBe(expected);
	});
});
