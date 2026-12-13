import { ILanguageItemList } from '@/core/types/interfaces/common/language';
import { atom } from 'jotai';

export const languageListState = atom<ILanguageItemList[]>([]);

export const activeLanguageIdState = atom<string | null>(null);

export const languagesFetchingState = atom<boolean>(false);

/** The language whose code is active, else the first one listed, else none. */
export const activeLanguageState = atom<ILanguageItemList | null>(
	(get) => get(languageListState).find(({ code }) => code === get(activeLanguageIdState)) ?? get(languageListState)[0] ?? null
);
export const currentLanguageState = atom('en');
