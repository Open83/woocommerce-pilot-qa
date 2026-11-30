import { runCLI } from '@wp-playground/cli';
import { buildBlueprint } from '../blueprint';

// Manual dev server: `npm run serve`, then open the printed URL. Admin: admin / password.
async function main() {
	const t0 = Date.now();
	const cli = await runCLI({ command: 'server', port: 9400, blueprint: buildBlueprint() as never });
	console.log(`READY ${cli.serverUrl} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	process.on('SIGINT', async () => {
		await cli[Symbol.asyncDispose]();
		process.exit(0);
	});
}
main();
