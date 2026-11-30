import { runCLI } from '@wp-playground/cli';
import { buildBlueprint } from '../blueprint';

/**
 * Gives every test a store to talk to.
 *  - BASE_URL set  -> use that already-running store (see `npm run store`). Nothing is booted.
 *  - BASE_URL unset -> boot a fresh pinned store for this run and shut it down afterwards.
 * CI never sets BASE_URL, so it always tests a freshly booted store.
 */
export default async function globalSetup() {
	if (process.env.BASE_URL) {
		console.log(`[setup] using existing store at ${process.env.BASE_URL}`);
		return;
	}
	const t0 = Date.now();
	const cli = await runCLI({ command: 'server', blueprint: buildBlueprint() as never });
	process.env.BASE_URL = cli.serverUrl; // inherited by the worker processes
	console.log(`[setup] booted store at ${cli.serverUrl} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	return async () => {
		await cli[Symbol.asyncDispose]();
	};
}
