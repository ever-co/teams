import { useMemo } from 'react';
import { useLanguageSettings } from '@/core/hooks';
import { clsxm } from '@/core/lib/utils';
import { Dropdown } from '@/core/components';
import { LanguageItem, mapLanguageItems } from './language-item';

type LanguageDropDownProps = {
	/** Language code shown when the store has no active language yet. */
	currentLanguage: string;
	/** Receives the code of the language the user picks. */
	onChangeLanguage: (code: string) => void;
};

/** Settings language picker: lists the tenant's languages and keeps the store, the cookie and the form in step. */
export const LanguageDropDown = ({ currentLanguage, onChangeLanguage }: LanguageDropDownProps) => {
	const { languages, activeLanguage, setActiveLanguage, languagesFetching } = useLanguageSettings();
	const options = useMemo(() => mapLanguageItems(languages), [languages]);

	// The store's active language wins; the form value is the fallback.
	const selected = useMemo<LanguageItem | null>(
		() => options.find((o) => o.key === activeLanguage?.code || o.key === currentLanguage) ?? null,
		[options, activeLanguage, currentLanguage]
	);

	const pick = (option: LanguageItem) => {
		if (!option.data) return;
		onChangeLanguage(option.data.code);
		setActiveLanguage(option.data);
	};

	const buttonClassName = clsxm(
		'h-9 rounded-md bg-card py-0 text-sm font-medium',
		options.length === 0 && ['py-2']
	);

	return (
		<Dropdown
			className="w-full"
			buttonClassName={buttonClassName}
			value={selected}
			onChange={pick}
			items={options}
			loading={languagesFetching}
		/>
	);
};
