/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { ChatConfigForm, type ChatConfig } from './chat-config-dialog';

jest.mock('next-intl', () => ({
	useTranslations: () => (key: string) => key
}));

function openSettings(config: ChatConfig | null) {
	const onSave = jest.fn();
	render(<ChatConfigForm config={config} onSave={onSave} onCancel={jest.fn()} />);
	return { onSave, model: screen.getByLabelText<HTMLInputElement>('chatConfig.MODEL_LABEL') };
}

function save() {
	fireEvent.click(screen.getByRole('button', { name: 'chatConfig.SAVE' }));
}

describe('the model in the assistant’s settings', () => {
	it('offers gpt-6-luna for OpenAI, at first and after looking at another provider', () => {
		const { model } = openSettings(null);
		expect(model.value).toBe('gpt-6-luna');

		fireEvent.click(screen.getByRole('radio', { name: 'Groq' }));
		fireEvent.click(screen.getByRole('radio', { name: 'OpenAI' }));

		expect(model.value).toBe('gpt-6-luna');
	});

	it('saves gpt-6-luna when the model is left empty', () => {
		const { onSave, model } = openSettings({ apiKey: 'sk-test', provider: 'openai', model: 'gpt-6.1-terra' });

		fireEvent.change(model, { target: { value: ' ' } });
		save();

		expect(onSave).toHaveBeenCalledWith({ apiKey: 'sk-test', provider: 'openai', model: 'gpt-6-luna' });
	});

	it('keeps a model typed by hand', () => {
		const { onSave, model } = openSettings({ apiKey: 'sk-test', provider: 'openai', model: 'gpt-6-luna' });

		fireEvent.change(model, { target: { value: 'gpt-6.1-terra' } });
		save();

		expect(onSave).toHaveBeenCalledWith({ apiKey: 'sk-test', provider: 'openai', model: 'gpt-6.1-terra' });
	});
});

describe('the assistant’s settings left open while the shown model changes', () => {
	const saved: ChatConfig = { apiKey: 'sk-test', provider: 'openai', model: 'gpt-4o-mini' };

	function openSettingsToFollow(config: ChatConfig) {
		const view = render(<ChatConfigForm config={config} onSave={jest.fn()} onCancel={jest.fn()} />);
		const showAgain = (next: ChatConfig) => {
			view.rerender(<ChatConfigForm config={next} onSave={jest.fn()} onCancel={jest.fn()} />);
		};
		return {
			showAgain,
			apiKey: screen.getByLabelText<HTMLInputElement>('chatConfig.API_KEY_LABEL'),
			model: screen.getByLabelText<HTMLInputElement>('chatConfig.MODEL_LABEL')
		};
	}

	it('keeps what the person is typing and shows the model that answers', () => {
		const { showAgain, apiKey, model } = openSettingsToFollow(saved);

		fireEvent.change(apiKey, { target: { value: 'sk-typed' } });
		showAgain({ ...saved, model: 'gpt-6-luna' });

		expect(apiKey.value).toBe('sk-typed');
		expect(model.value).toBe('gpt-6-luna');
	});

	it('keeps a model the person is typing', () => {
		const { showAgain, model } = openSettingsToFollow(saved);

		fireEvent.change(model, { target: { value: 'gpt-6.1-terra' } });
		showAgain({ ...saved, model: 'gpt-6-luna' });

		expect(model.value).toBe('gpt-6.1-terra');
	});

	it('still shows settings saved from another tab', () => {
		const { showAgain, apiKey, model } = openSettingsToFollow(saved);

		fireEvent.change(apiKey, { target: { value: 'sk-typed' } });
		showAgain({ apiKey: 'sk-other', provider: 'groq', model: 'llama-3.3-70b-versatile' });

		expect(apiKey.value).toBe('sk-other');
		expect(model.value).toBe('llama-3.3-70b-versatile');
	});
});
