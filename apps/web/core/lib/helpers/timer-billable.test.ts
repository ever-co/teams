import type { TOrganizationProject } from '@/core/types/schemas/organization/organization-project.schema';
import { pickedBillableOf, timerBillableOf } from './timer-billable';

const billableProject = { id: 'project-billable', billable: true } as TOrganizationProject;
const internalProject = { id: 'project-internal', billable: false } as TOrganizationProject;
const projects = [billableProject, internalProject];

describe('pickedBillableOf', () => {
	it('gives the value picked for the task, and none for a task nobody picked for', () => {
		expect(pickedBillableOf({ id: 'task-a' }, { 'task-a': false })).toBe(false);
		expect(pickedBillableOf({ id: 'task-b' }, { 'task-a': false })).toBeUndefined();
	});

	it('gives none for a start with no task, which has no id to pick for', () => {
		expect(pickedBillableOf({ projectId: 'project-billable' }, { 'task-a': false })).toBeUndefined();
		expect(pickedBillableOf({ id: '', projectId: 'project-billable' }, { '': true })).toBeUndefined();
	});
});

describe('timerBillableOf', () => {
	it('follows the project of a start with no task, which no pick overrides', () => {
		expect(timerBillableOf({ projectId: 'project-billable' }, projects, { 'task-a': false })).toBe(true);
		expect(timerBillableOf({ projectId: 'project-internal' }, projects, {})).toBe(false);
		expect(timerBillableOf({ projectId: null }, projects, {})).toBe(false);
	});

	it('keeps the pick of a task over its project, as before', () => {
		const task = { id: 'task-a', projectId: 'project-billable' };

		expect(timerBillableOf(task, projects, { 'task-a': false })).toBe(false);
	});

	it('is not billable for no start at all', () => {
		expect(timerBillableOf(null, projects, {})).toBe(false);
	});
});
