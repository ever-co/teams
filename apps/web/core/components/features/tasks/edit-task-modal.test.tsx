/** @jest-environment jsdom */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ITimeLog } from '@/core/types/interfaces/timer/time-log/time-log';
import { EditTaskModal } from './edit-task-modal';

// An API without labels on entries (#5368) unless a test says otherwise: the labels controls stay out, as before
let mockSupportsEntryLabels = false;
jest.mock('@/core/hooks/timer/use-entry-labels-support', () => ({
	useEntryLabelsSupport: () => mockSupportsEntryLabels
}));
// The labels picker has its own tests: here a button picks "support"
jest.mock('@/core/components/features/entry-labels/entry-labels-field', () => ({
	EntryLabelsField: ({ isShown, onChange }: { isShown: boolean; onChange: (labelIds: string[]) => void }) =>
		isShown ? (
			<button type="button" onClick={() => onChange(['support'])}>
				pick support
			</button>
		) : null
}));

type MockChildrenProps = { children?: React.ReactNode };

type MockOverlapRequest = {
	employeeId: string;
	periods: Array<{ start: Date; end: Date }>;
	ignoredLogId?: string;
	save: () => void | Promise<void>;
};

const mockUpdateTimeLog = jest.fn();
// The overlap lookup finds nothing unless a test holds the save: the guard has its own tests
const mockSaveAfterCheck = jest.fn((request: MockOverlapRequest) => request.save());

jest.mock('@/core/hooks/timesheet', () => ({
	useUpdateTimeLogMutation: () => ({ mutateAsync: mockUpdateTimeLog, isPending: false }),
	useTimeOverlapGuard: () => ({
		saveAfterCheck: mockSaveAfterCheck,
		isChecking: false,
		hasCheckFailed: false,
		isConfirmOpen: false,
		summary: { totalSeconds: 0, entries: [] },
		confirm: jest.fn(),
		cancel: jest.fn()
	})
}));
jest.mock('@/core/components/features/manual-time/time-overlap-confirm-dialog', () => ({
	TimeOverlapCheckError: () => null,
	TimeOverlapConfirmDialog: () => null
}));
// The entry keeps its task here: changing it has its own tests (edit-task-modal.task-change.test.tsx)
jest.mock('@/core/hooks/timesheet/use-time-log-task-choice', () => ({
	useTimeLogTaskChoice: () => ({
		canChangeTask: false,
		taskChoices: [],
		taskId: '',
		pickTask: jest.fn(),
		changedFields: {},
		keepSavedTask: jest.fn(),
		projectChoices: [],
		shownProject: null,
		followedProjectName: null
	})
}));
jest.mock('@/core/hooks', () => ({ useMyRolePermissionsQuery: () => ({ myPermissions: [] }) }));
jest.mock('@/core/hooks/organizations/projects/use-organization-projects-query', () => ({
	useOrganizationProjectsQuery: () => ({ organizationProjects: [] })
}));
jest.mock('jotai', () => ({ useAtomValue: () => ({ members: [] }) }));
jest.mock('@/core/stores', () => ({ activeTeamState: 'activeTeamState' }));
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { success: jest.fn() } }));
jest.mock('@/core/lib/utils', () => ({ clsxm: () => '' }));
jest.mock('@/core/lib/helpers/index', () => ({
	differenceBetweenHours: () => 0,
	secondsToTime: () => ({ hours: 0, minutes: 0 }),
	toDate: (value: string | Date) => new Date(value),
	formatTimeFromDate: (value: string | Date) => new Date(value).toTimeString().slice(0, 5)
}));
jest.mock('@/core/components', () => ({
	Modal: ({ children }: MockChildrenProps) => <>{children}</>,
	modalFooterClass: '',
	modalPrimaryActionClass: '',
	modalSecondaryActionClass: ''
}));
jest.mock('@/core/components/icons', () => ({ Clock: () => null, Spinner: () => null }));
jest.mock('@/core/components/common/input', () => ({ controlRecipe: '' }));
// The start and the end are the app's time fields, tested on their own (common/time-field.test.tsx): a text field
// that sends the time it holds, as `HH:mm`, stands in for them
jest.mock('@/core/components/common/time-field', () => ({
	TimeField: ({
		onChange,
		...props
	}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { onChange: (time: string) => void }) => (
		<input {...props} onChange={(event) => onChange(event.target.value)} />
	)
}));
jest.mock('@/core/components/duplicated-components/_button', () => ({
	Button: (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props} />
}));
jest.mock('@/core/components/teams/manage-member-component', () => ({
	getNestedValue: () => '',
	ManageOrMemberComponent: () => null
}));
// The calendar has its own tests: here a button picks 12 November
jest.mock('../../pages/timesheet/timesheet-filter-date', () => ({
	DatePickerFilter: ({ setDate }: { setDate: (date: Date) => void }) => (
		<button type="button" onClick={() => setDate(new Date(2026, 10, 12))}>
			pick 12 November
		</button>
	)
}));
jest.mock('../../timesheet/timesheet-action', () => ({ statusTable: [] }));
jest.mock('../../common/multiple-select', () => ({ CustomSelect: () => null }));
jest.mock('../../tasks/task-displays', () => ({ TaskNameInfoDisplay: () => null }));

const startedAt = new Date(2026, 10, 10, 9, 0);
const stoppedAt = new Date(2026, 10, 10, 10, 0);
const editedLog = {
	id: 'log-1',
	employeeId: 'employee-a',
	startedAt,
	stoppedAt,
	description: 'Call with the client',
	isBillable: true
} as unknown as ITimeLog;

const closeModal = jest.fn();

function renderEditDialog() {
	return render(<EditTaskModal isOpen closeModal={closeModal} timeLogData={editedLog} />);
}

function submitEditDialog() {
	const saveButton = screen.getByRole('button', { name: 'common.SAVE' });
	const form = saveButton.closest('form') as HTMLFormElement;
	fireEvent.submit(form);
}

describe('EditTaskModal overlap with time already recorded', () => {
	beforeEach(() => {
		mockUpdateTimeLog.mockResolvedValue(undefined);
	});

	it('hands the save to the overlap check, the edited entry left out, and sends nothing itself', () => {
		mockSaveAfterCheck.mockImplementationOnce(() => undefined);
		renderEditDialog();

		fireEvent.change(screen.getByLabelText('manualTime.END_TIME'), { target: { value: '11:30' } });
		submitEditDialog();

		expect(mockUpdateTimeLog).not.toHaveBeenCalled();
		expect(mockSaveAfterCheck).toHaveBeenCalledTimes(1);
		const [request] = mockSaveAfterCheck.mock.calls[0];
		expect(request.employeeId).toBe('employee-a');
		expect(request.ignoredLogId).toBe('log-1');
		expect(request.periods).toEqual([{ start: startedAt, end: new Date(2026, 10, 10, 11, 30) }]);

		// The save the check held is the dialog's own, for the interval that was checked
		void request.save();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ timeLogId: 'log-1', startedAt, stoppedAt: new Date(2026, 10, 10, 11, 30) })
		);
	});

	it('saves as before when the check finds nothing', () => {
		renderEditDialog();

		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ timeLogId: 'log-1', employeeId: 'employee-a', startedAt, stoppedAt })
		);
	});
});

describe('EditTaskModal and the labels of the entry (#5368)', () => {
	beforeEach(() => {
		mockSupportsEntryLabels = true;
		mockUpdateTimeLog.mockReset();
		mockUpdateTimeLog.mockResolvedValue(undefined);
	});

	afterEach(() => {
		mockSupportsEntryLabels = false;
	});

	it('keeps the labels read after the editor opened when only the notes change', () => {
		const { rerender } = render(<EditTaskModal isOpen closeModal={closeModal} timeLogData={editedLog} />);
		const labelledLog = { ...editedLog, tags: [{ id: 'meeting', name: 'meeting', color: '#2563eb' }] } as ITimeLog;
		rerender(<EditTaskModal isOpen closeModal={closeModal} timeLogData={labelledLog} />);

		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledTimes(1);
		const [payload] = mockUpdateTimeLog.mock.calls[0];
		expect(payload.tags).not.toEqual([]);
	});

	it('sends the labels the person picked', () => {
		renderEditDialog();

		fireEvent.click(screen.getByRole('button', { name: 'pick support' }));
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(expect.objectContaining({ tags: ['support'] }));
	});
});

describe('EditTaskModal and the seconds of the recorded times', () => {
	beforeEach(() => {
		mockUpdateTimeLog.mockReset();
		mockUpdateTimeLog.mockResolvedValue(undefined);
	});

	const at = (hours: number, minutes: number, seconds: number, day = 10) =>
		new Date(2026, 10, day, hours, minutes, seconds);
	const renderLog = (start: Date, stop: Date) =>
		render(
			<EditTaskModal
				isOpen
				closeModal={closeModal}
				timeLogData={{ ...editedLog, startedAt: start, stoppedAt: stop } as unknown as ITimeLog}
			/>
		);
	const startField = () => screen.getByLabelText('manualTime.START_TIME') as HTMLInputElement;
	const endField = () => screen.getByLabelText('manualTime.END_TIME') as HTMLInputElement;

	it.each([
		['an hour with seconds', at(9, 0, 50), at(10, 0, 10)],
		['less than a minute', at(9, 0, 5), at(9, 0, 50)],
		['across midnight', at(23, 50, 20), at(0, 20, 40, 11)]
	])('sends the times as recorded when only the notes change: %s', (_name, start, stop) => {
		renderLog(start, stop);

		fireEvent.change(screen.getByLabelText('modals.timeLog.notesPlaceholder'), { target: { value: 'New notes' } });
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ description: 'New notes', startedAt: start, stoppedAt: stop })
		);
	});

	it('keeps the seconds of the start when only the end changes', () => {
		renderLog(at(9, 0, 50), at(10, 0, 10));

		fireEvent.change(endField(), { target: { value: '10:30' } });
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(9, 0, 50), stoppedAt: at(10, 30, 0) })
		);
	});

	it('keeps the seconds of the end when only the start changes', () => {
		renderLog(at(9, 0, 50), at(10, 0, 10));

		fireEvent.change(startField(), { target: { value: '08:30' } });
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(8, 30, 0), stoppedAt: at(10, 0, 10) })
		);
	});

	it('keeps the seconds of both when the entry moves to another day', () => {
		renderLog(at(9, 0, 50), at(10, 0, 10));

		fireEvent.click(screen.getByRole('button', { name: 'pick 12 November' }));
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(9, 0, 50, 12), stoppedAt: at(10, 0, 10, 12) })
		);
	});

	it('gives the five minutes the fields show when the kept seconds would make the entry shorter', () => {
		renderLog(at(9, 0, 50), at(10, 0, 10));

		fireEvent.change(endField(), { target: { value: '09:05' } });
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(9, 0, 0), stoppedAt: at(9, 5, 0) })
		);
	});

	it('never turns an entry inside one minute into a day-long one when it moves to another day', () => {
		renderLog(at(23, 58, 5), at(23, 58, 50));

		fireEvent.click(screen.getByRole('button', { name: 'pick 12 November' }));
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(23, 58, 5, 12), stoppedAt: at(23, 58, 50, 12) })
		);
	});

	it('moves an entry across midnight with its end on the next day', () => {
		renderLog(at(23, 50, 20), at(0, 20, 40, 11));

		fireEvent.click(screen.getByRole('button', { name: 'pick 12 November' }));
		submitEditDialog();

		expect(mockUpdateTimeLog).toHaveBeenCalledWith(
			expect.objectContaining({ startedAt: at(23, 50, 20, 12), stoppedAt: at(0, 20, 40, 13) })
		);
	});

	it('asks for five minutes only once the times of a shorter entry are changed', () => {
		renderLog(at(9, 0, 0), at(9, 3, 0));

		expect(endField().min).toBe('');

		fireEvent.change(endField(), { target: { value: '09:04' } });

		expect(endField().min).toBe('09:05');
	});
});
