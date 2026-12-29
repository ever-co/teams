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
import type { ComponentType, ReactNode } from 'react';

type PictureProps = { src?: string; alt?: string };

type MarkdownParts = {
	img?: ComponentType<PictureProps>;
	a?: ComponentType<{ href?: string; children?: ReactNode }>;
};

function drawPicture(markdown: string, components?: MarkdownParts) {
	const picture = /^!\[([^\]]*)\]\(([^)]*)\)$/.exec(markdown.trim());
	if (!picture) return <p>{markdown}</p>;
	const [, alt, src] = picture;
	const Picture = components?.img;
	if (Picture) return <Picture src={src} alt={alt} />;
	// eslint-disable-next-line @next/next/no-img-element
	return <img src={src} alt={alt} />;
}

jest.mock('react-markdown', () => ({
	__esModule: true,
	default: ({ children, components }: { children: string; components?: MarkdownParts }) => {
		const linked = /^\[(!.*\))\]\(([^)]*)\)$/.exec(children.trim());
		if (linked && components?.a) {
			const Link = components.a;
			return <Link href={linked[2]}>{drawPicture(linked[1], components)}</Link>;
		}
		return drawPicture(children, components);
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

	it('draws a picture inside a link as the text of that link', () => {
		render(<Markdown>{`[![Quarterly chart](${PICTURE})](https://example.com/report)`}</Markdown>);

		const links = screen.getAllByRole('link');
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute('href')).toBe('https://example.com/report');
		expect(links[0].textContent).toBe('Quarterly chart');
	});

	it('names a linked picture without a description by the address the link opens', () => {
		render(<Markdown>{`[![](${PICTURE})](https://example.com/report)`}</Markdown>);

		const link = screen.getByRole('link');
		expect(link.getAttribute('href')).toBe('https://example.com/report');
		expect(link.textContent).toBe('https://example.com/report');
	});

	it('still draws the text of an answer', () => {
		render(<Markdown>Two tasks are due today.</Markdown>);

		expect(screen.getByText('Two tasks are due today.')).toBeTruthy();
	});
});
