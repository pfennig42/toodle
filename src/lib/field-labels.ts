import { m } from './paraglide/messages.js';
import type { FieldType } from './forms.js';
import type { IconName } from './components/Icon.svelte';

export function fieldTypeLabel(type: FieldType): string {
	return {
		short_text: m.field_type_short_text,
		long_text: m.field_type_long_text,
		number: m.field_type_number,
		date: m.field_type_date,
		single_choice: m.field_type_single_choice,
		multi_choice: m.field_type_multi_choice,
		checkbox: m.field_type_checkbox,
		travel: m.field_type_travel
	}[type]();
}

export function fieldTypeIcon(type: FieldType): IconName {
	return (
		{
			short_text: 'type-text',
			long_text: 'type-long',
			number: 'type-number',
			date: 'calendar',
			single_choice: 'type-single',
			multi_choice: 'type-multi',
			checkbox: 'type-check',
			travel: 'car'
		} as const
	)[type];
}
