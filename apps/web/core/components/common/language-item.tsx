import { clsxm } from '@/core/lib/utils';
import { DropdownItem } from '@/core/components';
import { ILanguageItemList as ILanguage } from '@/core/types/interfaces/common/language';

/** A language as an entry of the shared Dropdown: keyed by its code, carrying the language itself as data. */
export type LanguageItem = DropdownItem<ILanguage>;

type LanguageItemProps = {
	title?: string;
	className?: string;
	/** Accepted for compatibility with older callers; not rendered. */
	count?: number;
	color?: string;
	disabled?: boolean;
};

/** The row text of one language: its name, small, on a pointer row. */
export function LanguageItem({ title, className }: LanguageItemProps) {
	return (
		<div className={clsxm('flex items-center justify-start space-x-2 text-sm cursor-pointer py-1.5', className)}>
			<span className="text-foreground">{title}</span>
		</div>
	);
}

/** Turns the language list into Dropdown entries; the open list bolds the selected one. */
export function mapLanguageItems(languages: ILanguage[]): LanguageItem[] {
	return languages.map((language) => ({
		key: language.code,
		data: language,
		selectedLabel: <LanguageItem title={language.name} className="py-2 mb-0" />,
		Label: function LanguageOption({ selected }: { selected?: boolean }) {
			return (
				<div className="flex justify-between">
					<LanguageItem title={language.name} className={selected ? 'font-medium' : ''} />
				</div>
			);
		}
	}));
}
