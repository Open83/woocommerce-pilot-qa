import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SEED_PAYLOAD } from './data';

/**
 * Pinned versions. These are the single source of truth: the README,
 * the blueprint and the CI all read from here.
 */
export const VERSIONS = {
	php: '8.3',
	wordpress: '7.1.5',
	woocommerce: '11.3.1',
} as const;

export * from './data';

const payloadB64 = Buffer.from(JSON.stringify(SEED_PAYLOAD)).toString('base64');
const seedPhp = readFileSync(join(__dirname, 'seed.php'), 'utf8').replace('__PILOT_PAYLOAD_B64__', payloadB64);
const pilotEnvPhp = readFileSync(join(__dirname, 'pilot-env.php'), 'utf8').replace(
	'__PILOT_DEBUG__',
	process.env.PILOT_DEBUG === '1' ? '1' : '0', // diagnostics stay off unless explicitly requested
);

/** Blueprint (v1) that produces a ready-to-test WooCommerce store. */
export function buildBlueprint() {
	return {
		$schema: 'https://playground.wordpress.net/blueprint-schema.json',
		landingPage: '/shop/',
		preferredVersions: { php: VERSIONS.php, wp: VERSIONS.wordpress },
		features: { networking: true },
		steps: [
			{ step: 'writeFile', path: '/wordpress/wp-content/mu-plugins/pilot-env.php', data: pilotEnvPhp },
			{
				step: 'installPlugin',
				pluginData: {
					resource: 'url',
					url: `https://downloads.wordpress.org/plugin/woocommerce.${VERSIONS.woocommerce}.zip`,
				},
				options: { activate: true },
			},
			{ step: 'runPHP', code: seedPhp },
		],
	};
}
