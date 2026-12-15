'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { ChatConfig } from '@/core/components/features/chat-panel/components/chat-config-dialog';
import { chatModelOf } from '@/core/lib/chat/chat-models';

const CHAT_CONFIG_KEY = 'ever-teams-chat-config';

const configListeners = new Set<() => void>();

/** The settings as this browser holds them. */
let savedConfig: ChatConfig | null | undefined;
/** The same settings as the screens show them, and the saved ones they were made from. */
let shownConfig: ChatConfig | null = null;
let shownFrom: ChatConfig | null | undefined;

function readRawConfig() {
	try {
		return localStorage.getItem(CHAT_CONFIG_KEY);
	} catch {
		return null;
	}
}

function parseConfig(raw: string | null): ChatConfig | null {
	if (!raw) {
		return null;
	}
	try {
		return JSON.parse(raw) as ChatConfig;
	} catch {
		return null;
	}
}

function loadConfigFromStorage() {
	const raw = readRawConfig();
	savedConfig = parseConfig(raw);
}

/** The model shown is the one that answers, even when the saved one has stopped. */
function shownConfigOf(saved: ChatConfig | null): ChatConfig | null {
	if (!saved?.model) {
		return saved;
	}
	const model = chatModelOf(saved);
	if (model === saved.model) {
		return saved;
	}
	return { ...saved, model };
}

/**
 * Worked out again on each read: a tab left open over the day the saved model stops shows the model that answers
 * from its next render on, without a reload. The same object comes back while nothing changed.
 */
function readConfigSnapshot() {
	if (savedConfig === undefined) {
		loadConfigFromStorage();
	}
	const saved = savedConfig ?? null;
	const shown = shownConfigOf(saved);
	const isSameSaved = shownFrom === saved;
	const isSameModel = shownConfig?.model === shown?.model;
	if (!isSameSaved || !isSameModel) {
		shownConfig = shown;
		shownFrom = saved;
	}
	return shownConfig;
}

function readServerConfigSnapshot(): ChatConfig | null {
	return null;
}

function notifyConfigListeners() {
	configListeners.forEach((listener) => listener());
}

function handleStorageEvent(event: StorageEvent) {
	if (event.key !== CHAT_CONFIG_KEY) {
		return;
	}
	loadConfigFromStorage();
	notifyConfigListeners();
}

function subscribeToConfig(listener: () => void) {
	configListeners.add(listener);
	const isFirstListener = configListeners.size === 1;
	if (isFirstListener) {
		window.addEventListener('storage', handleStorageEvent);
	}
	return () => {
		configListeners.delete(listener);
		const hasNoListener = configListeners.size === 0;
		if (hasNoListener) {
			window.removeEventListener('storage', handleStorageEvent);
		}
	};
}

function storeConfig(config: ChatConfig) {
	savedConfig = config;
	notifyConfigListeners();
	try {
		const serialized = JSON.stringify(config);
		localStorage.setItem(CHAT_CONFIG_KEY, serialized);
	} catch {
		// Browser storage can be unavailable or full: the configuration then lasts for this page session.
	}
}

/**
 * The user's own AI configuration (provider, key, model), kept in this browser and shared by every AI surface:
 * the assistant and the editors' writing help read and save the same one.
 */
export function useAiConfig() {
	const config = useSyncExternalStore(subscribeToConfig, readConfigSnapshot, readServerConfigSnapshot);
	const saveConfig = useCallback((nextConfig: ChatConfig) => {
		storeConfig(nextConfig);
	}, []);
	const isConfigured = Boolean(config?.apiKey);
	return { config, isConfigured, saveConfig };
}
