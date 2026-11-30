import { runCLI } from '@wp-playground/cli';
import { buildBlueprint } from '../blueprint';

/**
 * Starts the pinned WooCommerce store once and keeps it running, so tests can be
 * re-run without paying the ~3 minute boot each time:
 *
 *   npm run store                       (terminal 1, wait for READY)
 *   BASE_URL=http://127.0.0.1:9400 npm test   (terminal 2)
 *
 * Stop with Ctrl+C. The store is in-memory per boot: restart it to get fresh data.
 * Admin login: admin / password.
 */
async function main() {
	const t0 = Date.now();
	const cli = await runCLI({ command: 'server', port: 9400, blueprint: buildBlueprint() as never });
	console.log(`\nREADY ${cli.serverUrl} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	console.log(`Run tests against it with BASE_URL=${cli.serverUrl}`);
	const stop = async () => {
		await cli[Symbol.asyncDispose]();
		process.exit(0);
	};
	process.on('SIGINT', stop);
	process.on('SIGTERM', stop);
}
main();
