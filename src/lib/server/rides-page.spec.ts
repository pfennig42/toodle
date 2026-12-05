import { describe, expect, it } from 'vitest';
import { DEMO_POINT, demoRides, freshDemoState } from './demo.js';
import { buildRidesPage, rideOutlook } from './rides-page.js';
import { coarsePoint } from './ride-view.js';
import { distanceKm } from './ride-matching.js';
import type { RideVisibility } from '#lib/ride-visibility.js';

/** The demo's made-up people make a handy test event. */
function outlookFor(id: string, rideVisibility: RideVisibility = 'public') {
	const { participants, links } = demoRides(freshDemoState());
	return rideOutlook({
		eventPoint: DEMO_POINT,
		rideVisibility,
		participants,
		links,
		me: participants.find((p) => p.registrationId === id) ?? null,
		directions: ['to', 'from']
	});
}

describe('rideOutlook', () => {
	it('tells someone looking for a ride how many drivers still have room', () => {
		expect(outlookFor('lena')).toEqual({ kind: 'drivers', count: 5 });
	});

	it('tells a driver how many people are still looking', () => {
		expect(outlookFor('kemal')).toEqual({ kind: 'seekers', count: 5 });
	});

	it('says nothing to someone who already rides with someone', () => {
		expect(outlookFor('mia')).toBeNull();
	});

	it('points to the organizers when they put the rides together', () => {
		expect(outlookFor('lena', 'internal')).toEqual({ kind: 'organizers' });
		expect(outlookFor('kemal', 'internal')).toBeNull();
	});

	it('counts only the good matches when that is all people see', () => {
		const outlook = outlookFor('lena', 'matched');
		expect(outlook?.kind).toBe('drivers');
		expect((outlook as { count: number }).count).toBeLessThanOrEqual(5);
	});
});

describe('the map', () => {
	function pageFor(id: string, rideVisibility: RideVisibility = 'public', isOrganizer = false) {
		const { participants, links, attendees } = demoRides(freshDemoState());
		return buildRidesPage({
			attendees,
			event: { id: 'demo', slug: 'demo', title: 'Demo', timezone: 'Europe/Berlin' },
			eventPoint: DEMO_POINT,
			rideVisibility,
			isOrganizer,
			participants,
			links,
			me: participants.find((p) => p.registrationId === id) ?? null,
			directions: ['to', 'from'],
			requested: 'to'
		});
	}

	it('rounds a point to the middle of its 500 m square – the same square every time', () => {
		const home = { lat: 50.9513, lon: 6.9172 };
		const shown = coarsePoint(home);
		expect(distanceKm(home, shown)).toBeLessThan(0.4);
		expect(coarsePoint({ lat: 50.9514, lon: 6.9173 })).toEqual(shown);
		expect(coarsePoint(shown)).toEqual(shown);
	});

	it('shows exactly the people of the lists, never at their real point', () => {
		const page = pageFor('lena');
		const listed = [...page.view!.drivers, ...page.view!.seekers].map((p) => p.registrationId);
		// someone in both lists (Noah, flexible) is one dot
		expect(page.map!.people.map((p) => p.id).sort()).toEqual([...new Set(listed)].sort());
		expect(page.map!.people.find((p) => p.id === 'noah')?.kind).toBe('flexible');
		const { participants } = demoRides(freshDemoState());
		for (const p of page.map!.people) {
			const real = participants.find((x) => x.registrationId === p.id)!.legs.to!;
			expect([p.lat, p.lon]).not.toEqual([real.lat, real.lon]);
		}
		// your own start is yours
		expect(page.map!.me).toEqual({ lat: 49.402, lon: 8.687 });
		// …and so are your other pick-up places: the map shows them where they are
		expect(page.map!.spots).toEqual([{ label: 'Eppelheim', lat: 49.4015, lon: 8.6335 }]);
	});

	it('knows who already rides with whom – the lines on the map', () => {
		const page = pageFor('lena');
		expect(page.map!.people.find((p) => p.id === 'mia')).toMatchObject({
			with: 'jonas',
			settled: true
		});
		expect(page.map!.people.find((p) => p.id === 'kemal')).toMatchObject({
			with: null,
			settled: false
		});
		expect(pageFor('jonas').map!.myPassengers).toEqual(['mia']);
	});

	it('follows the event’s visibility – the organizers see everyone', () => {
		expect(pageFor('lena', 'internal').map!.people).toEqual([]);
		expect(pageFor('lena', 'matched').map!.people.length).toBe(
			pageFor('lena', 'matched').view!.drivers.length
		);
		expect(pageFor('lena', 'internal', true).map!.people.length).toBe(
			pageFor('lena').map!.people.length
		);
	});
});

describe('the table below the map', () => {
	function others(rideVisibility: RideVisibility, withAttendees = true) {
		const { participants, links, attendees } = demoRides(freshDemoState());
		return buildRidesPage({
			event: { id: 'demo', slug: 'demo', title: 'Demo', timezone: 'Europe/Berlin' },
			eventPoint: DEMO_POINT,
			rideVisibility,
			isOrganizer: false,
			participants,
			links,
			me: participants.find((p) => p.registrationId === 'lena') ?? null,
			directions: ['to', 'from'],
			requested: 'to',
			attendees: withAttendees ? attendees : null
		}).others;
	}

	it('names who comes another way, who isn’t sure and who can’t come – nothing more', () => {
		expect(others('public')).toEqual([
			{ id: 'ben', name: 'Ben', status: 'coming', mode: 'transit' },
			{ id: 'tom', name: 'Tom', status: 'maybe', mode: null },
			{ id: 'lea', name: 'Lea', status: 'declined', mode: null }
		]);
	});

	it('leaves out whoever the ride lists leave out, unless rides are public', () => {
		expect(others('matched').map((p) => p.id)).toEqual(['tom', 'lea']);
		expect(others('internal').map((p) => p.id)).toEqual(['tom', 'lea']);
	});

	it('is empty when „Wer kommt?“ is not for this viewer', () => {
		expect(others('public', false)).toEqual([]);
	});
});
