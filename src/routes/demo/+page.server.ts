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
import { parseMeet } from '#lib/server/ride-meet.js';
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
	const { participants, links, attendees } = demoRides(state);
	const { startsAt, endsAt } = demoDates();
	// two steps: first the scene and who you want to be, then the rides
	const step = url.searchParams.get('step') === 'rides' ? ('rides' as const) : ('start' as const);
	return {
		persona: state.as,
		step,
		changed: JSON.stringify(state) !== JSON.stringify(freshDemoState(state.as)),
		when: { startsAt, endsAt },
		place: DEMO_PLACE,
		rides: buildRidesPage({
			event: event(),
			eventPoint: DEMO_POINT,
			place: DEMO_PLACE.name,
			rideVisibility: 'public',
			isOrganizer: false,
			participants,
			links,
			me: participants.find((p) => p.registrationId === state.as) ?? null,
			directions: DIRECTIONS,
			requested: url.searchParams.get('dir'),
			attendees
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
		const meet = parseMeet(form.get('meet'), passenger!.legs[direction]);
		if (meet === undefined) return fail(400, { error: 'meet' as const });
		const id = `${direction}-${driver!.registrationId}-${passenger!.registrationId}`;
		// like the real page: riding with someone else instead replaces the old ride
		state.links = state.links.filter(
			(l) => !(l.direction === direction && l.passengerRegistrationId === passenger!.registrationId)
		);
		state.links.push({
			id,
			direction,
			driverRegistrationId: driver!.registrationId,
			passengerRegistrationId: passenger!.registrationId,
			meet
		});
		writeDemoState(cookies, state);
		return { linked: id };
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

	meet: async ({ cookies, request }) => {
		const state = readDemoState(cookies);
		const form = await request.formData();
		const link = state.links.find((l) => l.id === String(form.get('link')));
		if (!link || !canUnlink({ registrationId: state.as, isOrganizer: false }, link))
			return fail(403, { error: 'forbidden' as const });
		const passenger = demoRides(state).participants.find(
			(p) => p.registrationId === link.passengerRegistrationId
		);
		const meet = parseMeet(form.get('meet'), passenger?.legs[link.direction]);
		if (meet === undefined) return fail(400, { error: 'meet' as const });
		link.meet = meet;
		writeDemoState(cookies, state);
		return { meet: true };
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
