import { fail } from '@sveltejs/kit';
import type { TravelDirection } from '#lib/forms.js';
import { CAR_STATUSES, type CarStatus } from '#lib/registration.js';
import {
	DEMO_PERSONAS,
	DEMO_PLACE,
	DEMO_POINT,
	DEMO_TIMEZONE,
	demoDates,
	demoRides,
	freshDemoState,
	readDemoState,
	writeDemoState,
	type DemoPersona
} from '#lib/server/demo.js';
import { canLink, canUnlink, isDriver } from '#lib/server/ride-matching.js';
import { buildRidesPage } from '#lib/server/rides-page.js';
import { m } from '#lib/paraglide/messages.js';
import type { Actions, PageServerLoad } from './$types';

const event = () => ({
	id: 'demo',
	slug: 'demo',
	title: m.demo_event_title(),
	timezone: DEMO_TIMEZONE
});

const DIRECTIONS: TravelDirection[] = ['to', 'from'];

export const load: PageServerLoad = ({ url, cookies }) => {
	const state = readDemoState(cookies);
	const as = url.searchParams.get('as');
	if (DEMO_PERSONAS.includes(as as DemoPersona) && as !== state.as) {
		state.as = as as DemoPersona;
		writeDemoState(cookies, state);
	}
	const { participants, links } = demoRides(state);
	const { startsAt, endsAt } = demoDates();
	return {
		persona: state.as,
		changed: JSON.stringify(state) !== JSON.stringify(freshDemoState(state.as)),
		when: { startsAt, endsAt },
		place: DEMO_PLACE,
		people: participants.length,
		rides: buildRidesPage({
			event: event(),
			eventPoint: DEMO_POINT,
			rideVisibility: 'public',
			isOrganizer: false,
			participants,
			links,
			me: participants.find((p) => p.registrationId === state.as) ?? null,
			directions: DIRECTIONS,
			requested: url.searchParams.get('dir')
		})
	};
};

const dirParam = (v: FormDataEntryValue | null): TravelDirection | null =>
	v === 'to' || v === 'from' ? v : null;

/* The same rules as the real ride page – only the result goes into the visitor's cookie. */
export const actions: Actions = {
	link: async ({ cookies, request }) => {
		const state = readDemoState(cookies);
		const { participants, links } = demoRides(state);
		const form = await request.formData();
		const direction = dirParam(form.get('direction'));
		const driver = participants.find((p) => p.registrationId === form.get('driver'));
		const passenger = participants.find((p) => p.registrationId === form.get('passenger'));
		const actor = { registrationId: state.as, isOrganizer: false };
		if (!direction || !canLink(actor, driver, passenger, direction, links))
			return fail(403, { error: 'forbidden' as const });
		state.links.push({
			id: `${direction}-${driver!.registrationId}-${passenger!.registrationId}`,
			direction,
			driverRegistrationId: driver!.registrationId,
			passengerRegistrationId: passenger!.registrationId
		});
		writeDemoState(cookies, state);
		return { linked: true };
	},

	unlink: async ({ cookies, request }) => {
		const state = readDemoState(cookies);
		const id = String((await request.formData()).get('link'));
		const link = state.links.find((l) => l.id === id);
		if (!link || !canUnlink({ registrationId: state.as, isOrganizer: false }, link))
			return fail(403, { error: 'forbidden' as const });
		state.links = state.links.filter((l) => l !== link);
		writeDemoState(cookies, state);
		return { unlinked: true };
	},

	carStatus: async ({ cookies, request }) => {
		const state = readDemoState(cookies);
		const me = demoRides(state).participants.find((p) => p.registrationId === state.as);
		const form = await request.formData();
		const direction = dirParam(form.get('direction'));
		const status = form.get('status') as CarStatus;
		if (!me || !direction || !CAR_STATUSES.includes(status) || !isDriver(me.legs[direction]))
			return fail(403, { error: 'forbidden' as const });
		state.status = status;
		writeDemoState(cookies, state);
		return { status };
	},

	reset: ({ cookies }) => {
		const state = readDemoState(cookies);
		writeDemoState(cookies, freshDemoState(state.as));
		return { reset: true };
	}
};
