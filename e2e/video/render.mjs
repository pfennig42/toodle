/**
 * Records the demo video and cuts it for the start page: the browser's pictures (one per change,
 * see record() in demo.video.ts) become a film, every part at the pace the film marked, parts
 * with pace 0 cut out. One take per language, light/dark and shape, one after the other (not at
 * once: the capture rate drops when the machine is busy). Writes
 * static/video/demo-{lang}-{theme}-{shape}.{mp4,webm,jpg}. Needs ffmpeg.
 * `-- de-dark-landscape en-light-portrait` records only these; `--cut-only` cuts the last take
 * again without recording (give exactly one variant then).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

/** @param {string} cmd @param {string[]} args @param {NodeJS.ProcessEnv} [env] */
const run = (cmd, args, env) =>
	execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });

const ALL = ['en', 'de'].flatMap((lang) =>
	['light', 'dark'].flatMap((theme) =>
		['portrait', 'landscape'].map((shape) => `${lang}-${theme}-${shape}`)
	)
);
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const unknown = asked.filter((a) => !ALL.includes(a));
if (unknown.length)
	throw new Error(`unknown variant: ${unknown.join(', ')} – one of ${ALL.join(', ')}`);
const variants = asked.length ? asked : ALL;
const cutOnly = process.argv.includes('--cut-only');
if (cutOnly && variants.length !== 1) throw new Error('--cut-only needs exactly one variant');

for (const name of variants) {
	const [lang, theme, shape] = name.split('-');
	if (!cutOnly)
		run('npx', ['playwright', 'test', '-c', 'playwright.video.config.ts'], {
			VIDEO_LANG: lang,
			VIDEO_THEME: theme,
			VIDEO_SHAPE: shape
		});
	cutFilm(name);
}

/** @param {string} name */
function cutFilm(name) {
	const dir = 'e2e/.tmp-video/' + readdirSync('e2e/.tmp-video').find((d) => d.startsWith('demo'));

	// 1 · the pictures as a film in real time (each one stays until the next)
	/** @type {{ file: string; at: number }[]} */
	const frames = JSON.parse(readFileSync(`${dir}/frames/frames.json`, 'utf-8'));
	/** @type {{ at: number; speed: number }[]} */
	const marks = JSON.parse(readFileSync(`${dir}/marks.json`, 'utf-8'));
	const zero = frames[0].at;
	const end = marks.at(-1)?.at ?? frames.at(-1)?.at ?? zero;
	const list = frames
		.map((f, i) => `file '${f.file}'\nduration ${((frames[i + 1]?.at ?? end) - f.at).toFixed(4)}`)
		.join('\n');
	writeFileSync(`${dir}/frames/list.txt`, `${list}\nfile '${frames.at(-1)?.file}'\n`);
	const raw = `${dir}/raw.mp4`;
	run('ffmpeg', [
		'-y',
		'-v',
		'error',
		'-f',
		'concat',
		'-safe',
		'0',
		'-i',
		`${dir}/frames/list.txt`,
		'-vf',
		'fps=30,format=yuv420p',
		'-c:v',
		'libx264',
		'-crf',
		'12',
		'-preset',
		'fast',
		raw
	]);

	// 2 · cut and pace
	const parts = marks
		.map((m, i) => ({ from: m.at - zero, to: (marks[i + 1]?.at ?? end) - zero, speed: m.speed }))
		.filter((p) => p.speed > 0 && p.to > p.from);
	const filter =
		parts
			.map(
				(p, i) =>
					`[0:v]trim=start=${p.from.toFixed(3)}:end=${p.to.toFixed(3)},setpts=(PTS-STARTPTS)/${p.speed}[p${i}]`
			)
			.join(';') +
		`;${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1:a=0,fps=30[out]`;

	const out = `static/video/demo-${name}`;
	mkdirSync('static/video', { recursive: true });
	/** @param {string[]} args */
	const cut = (args) =>
		run('ffmpeg', [
			'-y',
			'-v',
			'error',
			'-i',
			raw,
			'-filter_complex',
			filter,
			'-map',
			'[out]',
			'-an',
			...args
		]);
	cut([
		'-c:v',
		'libx264',
		'-preset',
		'slow',
		'-crf',
		'27',
		'-pix_fmt',
		'yuv420p',
		'-movflags',
		'+faststart',
		`${out}.mp4`
	]);
	cut(['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-row-mt', '1', `${out}.webm`]);
	// the first picture, shown before it plays (and with reduced motion)
	run('ffmpeg', [
		'-y',
		'-v',
		'error',
		'-i',
		`${out}.mp4`,
		'-frames:v',
		'1',
		'-q:v',
		'3',
		`${out}.jpg`
	]);
	const total = parts.reduce((s, p) => s + (p.to - p.from) / p.speed, 0);
	console.log(`${out}.{mp4,webm,jpg} – ${total.toFixed(1)} s`);
}
