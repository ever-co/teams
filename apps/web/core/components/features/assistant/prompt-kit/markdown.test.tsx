/**
 * @jest-environment jsdom
 */
/**
 * A picture in an assistant answer must not load by itself: its address is written by the model, which can repeat
 * instructions hidden in a pasted text or a file, and loading it would send the conversation to a host the reader did
 * not choose. It is drawn as a link instead.
 *
 * react-markdown is ESM only: its stand-in draws a Markdown picture the way it does, with the `img` of `components`.
 */
import { render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';

type PictureProps = { src?: string; alt?: string };

jest.mock('react-markdown', () => ({
	__esModule: true,
	default: ({ children, components }: { children: string; components?: { img?: ComponentType<PictureProps> } }) => {
		const picture = /^!\[([^\]]*)\]\(([^)]*)\)$/.exec(children.trim());
		if (!picture) return <p>{children}</p>;
		const [, alt, src] = picture;
		const Picture = components?.img;
		if (Picture) return <Picture src={src} alt={alt} />;
		// eslint-disable-next-line @next/next/no-img-element
		return <img src={src} alt={alt} />;
	}
}));
jest.mock('remark-breaks', () => ({ __esModule: true, default: () => undefined }));
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => undefined }));
jest.mock('marked', () => ({ marked: { lexer: (markdown: string) => [{ raw: markdown }] } }));
jest.mock('./code-block', () => ({ CodeBlock: () => null, CodeBlockCode: () => null }));

import { Markdown } from './markdown';

const PICTURE = 'https://pictures.example.net/pixel.png?note=quarterly-plan';

describe('Markdown of an assistant answer', () => {
	it('draws a picture as a link, so nothing is loaded before a click', () => {
		const { container } = render(<Markdown>{`![Quarterly chart](${PICTURE})`}</Markdown>);

		expect(container.querySelector('img')).toBeNull();
		const link = screen.getByRole('link', { name: 'Quarterly chart' });
		expect(link.getAttribute('href')).toBe(PICTURE);
		expect(link.getAttribute('rel')).toBe('noopener noreferrer');
	});

	it('names a picture without a description by its address', () => {
		render(<Markdown>{`![](${PICTURE})`}</Markdown>);

		expect(screen.getByRole('link', { name: PICTURE })).toBeTruthy();
	});

	it('still draws the text of an answer', () => {
		render(<Markdown>Two tasks are due today.</Markdown>);

		expect(screen.getByText('Two tasks are due today.')).toBeTruthy();
	});
});
