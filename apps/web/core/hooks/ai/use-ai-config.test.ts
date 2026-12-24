/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import type { ChatConfig } from '@/core/components/features/chat-panel/components/chat-config-dialog';
import { useAiConfig } from './use-ai-config';

const CONFIG_KEY = 'ever-teams-chat-config';
const SAVED: ChatConfig = { apiKey: 'sk-test', provider: 'openai', model: 'gpt-4o-mini' };

function onDate(date: string) {
	jest.spyOn(Date, 'now').mockReturnValue(Date.parse(date));
}

/** The settings as the app reads them from the browser: here after another tab saved them. */
function readSaved(saved: ChatConfig) {
	const { result } = renderHook(() => useAiConfig());
	act(() => {
		localStorage.setItem(CONFIG_KEY, JSON.stringify(saved));
		window.dispatchEvent(new StorageEvent('storage', { key: CONFIG_KEY }));
	});
	return result;
}

function savedInBrowser() {
	return JSON.parse(String(localStorage.getItem(CONFIG_KEY))) as ChatConfig;
}

afterEach(() => {
	jest.restoreAllMocks();
	localStorage.clear();
});

describe('a saved gpt-4o-mini', () => {
	it('is shown as saved while OpenAI serves it', () => {
		onDate('2027-01-13T23:59:59Z');

		expect(readSaved(SAVED).current.config).toEqual(SAVED);
	});

	it('is shown as gpt-6-luna once it has stopped, and what the browser holds is not rewritten', () => {
		onDate('2027-01-14T00:00:00Z');

		const result = readSaved(SAVED);

		expect(result.current.config).toEqual({ ...SAVED, model: 'gpt-6-luna' });
		expect(result.current.isConfigured).toBe(true);
		expect(savedInBrowser()).toEqual(SAVED);
	});

	it('is shown as gpt-6-luna when it is typed again after that day', () => {
		onDate('2027-01-14T00:00:00Z');
		const { result } = renderHook(() => useAiConfig());

		act(() => result.current.saveConfig(SAVED));

		expect(result.current.config?.model).toBe('gpt-6-luna');
	});

	it('is shown as gpt-6-luna in a tab left open over that day, without a reload', () => {
		onDate('2027-01-13T23:59:59Z');
		const { result, rerender } = renderHook(() => useAiConfig());
		act(() => {
			localStorage.setItem(CONFIG_KEY, JSON.stringify(SAVED));
			window.dispatchEvent(new StorageEvent('storage', { key: CONFIG_KEY }));
		});
		expect(result.current.config?.model).toBe('gpt-4o-mini');

		onDate('2027-01-14T00:00:01Z');
		rerender();

		expect(result.current.config?.model).toBe('gpt-6-luna');
		expect(savedInBrowser()).toEqual(SAVED);
	});

	it('stays on an endpoint of their own', () => {
		onDate('2027-01-14T00:00:00Z');
		const ownEndpoint: ChatConfig = { ...SAVED, provider: 'custom', baseURL: 'https://llm.example.com/v1' };

		expect(readSaved(ownEndpoint).current.config).toEqual(ownEndpoint);
	});
});

it('reads no settings from a damaged entry', () => {
	const { result } = renderHook(() => useAiConfig());

	act(() => {
		localStorage.setItem(CONFIG_KEY, 'null');
		window.dispatchEvent(new StorageEvent('storage', { key: CONFIG_KEY }));
	});

	expect(result.current).toMatchObject({ config: null, isConfigured: false });
});
