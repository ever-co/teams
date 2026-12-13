import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { Moon, Sun } from '@/core/components/icons';

/** One 30 px square per theme; the light square is filled while the light theme is on, the dark one while dark is on. */
const SQUARE = 'flex size-[30px] items-center justify-center rounded-md';

function ToggleThemeContainer() {
	const t = useTranslations();
	const { setTheme } = useTheme();

	return (
		<div className="toggleThemeContainer">
			<button
				type="button"
				className="border-none"
				aria-label={t('common.THEME_LIGHT')}
				onClick={() => setTheme('light')}
			>
				<span className={`${SQUARE} bg-foreground text-white dark:bg-transparent`}>
					<Sun className="size-5" aria-hidden="true" />
				</span>
			</button>
			<button
				type="button"
				className="border-none"
				aria-label={t('common.THEME_DARK')}
				onClick={() => setTheme('dark')}
			>
				<span className={`${SQUARE} bg-transparent dark:bg-foreground/15`}>
					<Moon className="size-4" aria-hidden="true" />
				</span>
			</button>
		</div>
	);
}

export default ToggleThemeContainer;
