/**
 * The description of a task is HTML another member may have written, and the editor puts it in the page of its WebView
 * as it is. The HTML is rebuilt here from the tags and attributes a description is made of, so that nothing in it runs.
 */

const KEPT_TAGS = new Set([
	'a',
	'b',
	'blockquote',
	'br',
	'code',
	'del',
	'div',
	'em',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'hr',
	'i',
	'iframe',
	'img',
	'input',
	'ins',
	'label',
	'li',
	'mark',
	'ol',
	'p',
	'pre',
	's',
	'span',
	'strike',
	'strong',
	'sub',
	'sup',
	'table',
	'tbody',
	'td',
	'tfoot',
	'th',
	'thead',
	'tr',
	'u',
	'ul'
]);

const KEPT_ATTRIBUTES = new Set([
	'align',
	'allowfullscreen',
	'alt',
	'checked',
	'class',
	'colspan',
	'dir',
	'frameborder',
	'height',
	'href',
	'rel',
	'rowspan',
	'spellcheck',
	'src',
	'start',
	'style',
	'target',
	'title',
	'type',
	'width'
]);

const DATA_ATTRIBUTE = /^data-[a-z0-9-]+$/;

// What these hold is no text of the description.
const TAGS_WITHOUT_TEXT = new Set(['iframe', 'script', 'style']);

const ADDRESS_ATTRIBUTES = new Set(['href', 'src']);
const WEB_ADDRESS = /^(?:https?|mailto|tel):/i;
const IMAGE_DATA = /^data:image\/(?:png|jpe?g|gif|webp);base64,/i;
// No scheme: neither ":" nor a character reference that could stand for one before the path.
const RELATIVE_ADDRESS = /^[^:&\s]*(?:[/?#]|$)/;

const TAG_START = /<(\/?)([a-z][^\s/>]*)/iy;
const TAG_END = /[\s/]*>/y;
const ATTRIBUTE = /[\s/]*([^\s/>=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>][^\s>]*)))?/y;

interface Attribute {
	name: string;
	value: string;
}

interface Tag {
	name: string;
	isClosing: boolean;
	attributes: Attribute[];
	/** Where the text after the tag starts. */
	end: number;
}

function matchAt(pattern: RegExp, html: string, position: number): RegExpExecArray | null {
	pattern.lastIndex = position;
	return pattern.exec(html);
}

/** The tag that starts at `start`, or null when the "<" there starts none. */
function readTag(html: string, start: number): Tag | null {
	const opening = matchAt(TAG_START, html, start);
	if (!opening) {
		return null;
	}
	const [text, slash, name] = opening;
	const tag: Tag = { name: name.toLowerCase(), isClosing: slash === '/', attributes: [], end: html.length };
	let position = start + text.length;
	while (position < html.length) {
		const closing = matchAt(TAG_END, html, position);
		if (closing) {
			tag.end = position + closing[0].length;
			return tag;
		}
		const attribute = matchAt(ATTRIBUTE, html, position);
		if (attribute) {
			const [matched, attributeName, doubleQuoted, singleQuoted, unquoted] = attribute;
			const value = doubleQuoted ?? singleQuoted ?? unquoted ?? '';
			tag.attributes.push({ name: attributeName.toLowerCase(), value });
			position += matched.length;
		} else {
			position += 1;
		}
	}
	// A tag that never ends is not one: a browser drops it too.
	return { ...tag, name: '' };
}

function isKeptAddress(tagName: string, value: string): boolean {
	const address = value.trim();
	if (tagName === 'iframe') {
		return /^https?:/i.test(address);
	}
	if (tagName === 'img' && IMAGE_DATA.test(address)) {
		return true;
	}
	return WEB_ADDRESS.test(address) || RELATIVE_ADDRESS.test(address);
}

function isKeptAttribute(tagName: string, { name, value }: Attribute): boolean {
	const isKnown = KEPT_ATTRIBUTES.has(name) || DATA_ATTRIBUTE.test(name);
	if (!isKnown) {
		return false;
	}
	if (ADDRESS_ATTRIBUTES.has(name)) {
		return isKeptAddress(tagName, value);
	}
	return true;
}

const escapeText = (text: string): string => text.replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeValue = (value: string): string => escapeText(value).replace(/"/g, '&quot;');

function attributesHtml(tag: Tag): string {
	const kept = tag.attributes.filter((attribute) => isKeptAttribute(tag.name, attribute));
	return kept.map(({ name, value }) => ` ${name}="${escapeValue(value)}"`).join('');
}

function tagHtml(tag: Tag): string {
	if (!KEPT_TAGS.has(tag.name)) {
		return '';
	}
	if (tag.name === 'iframe') {
		return frameHtml(tag);
	}
	if (tag.isClosing) {
		return `</${tag.name}>`;
	}
	return `<${tag.name}${attributesHtml(tag)}>`;
}

// Written closed at once: a frame left open would hold the rest of the editor's page.
function frameHtml(tag: Tag): string {
	if (tag.isClosing) {
		return '';
	}
	return `<iframe${attributesHtml(tag)}></iframe>`;
}

/** Where the closing tag of `name` starts from `position` on, or the end of the HTML without one. */
function closingTagStart(html: string, name: string, position: number): number {
	const found = html.slice(position).search(new RegExp(`</${name}[\\s/>]`, 'i'));
	if (found < 0) {
		return html.length;
	}
	return position + found;
}

function endAfter(html: string, terminator: string, position: number): number {
	const found = html.indexOf(terminator, position);
	if (found < 0) {
		return html.length;
	}
	return found + terminator.length;
}

/** Where a comment, a doctype or a processing instruction that starts at `start` ends, or null when none starts there. */
function markupDeclarationEnd(html: string, start: number): number | null {
	if (html.startsWith('<!--', start)) {
		return endAfter(html, '-->', start + 2);
	}
	if (html.startsWith('<!', start) || html.startsWith('<?', start)) {
		return endAfter(html, '>', start + 2);
	}
	return null;
}

/** The description's HTML with the formatting, links and images it is made of, and nothing that runs. */
export function safeDescriptionHtml(html: string | null | undefined): string {
	const source = html ?? '';
	let safe = '';
	let position = 0;
	while (position < source.length) {
		const next = source.indexOf('<', position);
		if (next < 0) {
			return safe + escapeText(source.slice(position));
		}
		safe += escapeText(source.slice(position, next));
		const declarationEnd = markupDeclarationEnd(source, next);
		const tag = readTag(source, next);
		if (declarationEnd !== null) {
			position = declarationEnd;
		} else if (tag) {
			safe += tagHtml(tag);
			position = tag.end;
			if (!tag.isClosing && TAGS_WITHOUT_TEXT.has(tag.name)) {
				position = closingTagStart(source, tag.name, tag.end);
			}
		} else {
			safe += '&lt;';
			position = next + 1;
		}
	}
	return safe;
}
