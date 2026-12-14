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
