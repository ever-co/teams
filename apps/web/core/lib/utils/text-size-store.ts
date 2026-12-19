import { TEXT_SIZE_ATTRIBUTE, parseTextSize, type TextSize } from './text-size';

type Listener = () => void;

const listeners = new Set<Listener>();

/** Set once this tab has chosen or loaded a size of its own; until then the page keeps the size the server rendered. */
let publishedTextSize: TextSize | undefined;

export function subscribeToTextSize(listener: Listener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function readPublishedTextSize(): TextSize | undefined {
	return publishedTextSize;
}

export function publishTextSize(size: TextSize): void {
	if (publishedTextSize === size) {
		return;
	}
	publishedTextSize = size;
	listeners.forEach((listener) => listener());
}

export function readRootTextSize(root: HTMLElement = document.documentElement): TextSize {
	return parseTextSize(root.getAttribute(TEXT_SIZE_ATTRIBUTE));
}
