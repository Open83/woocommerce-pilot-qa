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

/** Faults that blueprint/pilot-faults.php can inject. Used only to show the tests can fail (docs/PROOF-OF-FAILURE.md). */
export const FAULTS = ['sale-price-wrong', 'coupon-half-discount', 'stock-not-reduced'] as const;

/** The fault-injection plugin, or nothing: it is not in the store at all unless PILOT_FAULT is set. */
function faultSteps() {
	const requested = (process.env.PILOT_FAULT ?? '').split(',').map((s) => s.trim()).filter(Boolean);
	if (requested.length === 0) return [];
	if (process.env.CI) throw new Error('PILOT_FAULT must never be set in CI');
	const unknown = requested.filter((f) => !(FAULTS as readonly string[]).includes(f));
	if (unknown.length > 0) throw new Error(`Unknown PILOT_FAULT: ${unknown.join(', ')}. Known: ${FAULTS.join(', ')}`);
	console.warn(`\n*** FAULT INJECTION ACTIVE: ${requested.join(', ')} (store behaviour is deliberately broken) ***\n`);
	const php = readFileSync(join(__dirname, 'pilot-faults.php'), 'utf8').replace('__PILOT_FAULT__', requested.join(','));
	return [{ step: 'writeFile', path: '/wordpress/wp-content/mu-plugins/pilot-faults.php', data: php }];
}

/** Blueprint (v1) that produces a ready-to-test WooCommerce store. */
export function buildBlueprint() {
	return {
		$schema: 'https://playground.wordpress.net/blueprint-schema.json',
		landingPage: '/shop/',
		preferredVersions: { php: VERSIONS.php, wp: VERSIONS.wordpress },
		features: { networking: true },
		steps: [
			{ step: 'writeFile', path: '/wordpress/wp-content/mu-plugins/pilot-env.php', data: pilotEnvPhp },
			...faultSteps(),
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
