import type { FullResult, Reporter, TestCase, TestResult, TestStep } from '@playwright/test/reporter';

/**
 * Fails the whole run if any test that PASSED executed zero assertions.
 *
 * A test that only navigates and clicks can never fail on a wrong outcome, so a green
 * result from it is meaningless. Every `expect(...)` call (including `expect.soft`,
 * `expect.poll` and expects inside helper functions) is a step with category "expect",
 * which is what is counted here.
 *
 * Enabled in playwright.config.ts, so it runs locally and in CI.
 */
export default class ZeroAssertionsReporter implements Reporter {
	private expectsByAttempt = new Map<string, number>();
	private offenders: string[] = [];
	private checked = 0;

	private key(test: TestCase, result: TestResult) {
		return `${test.id}#${result.retry}`;
	}

	onStepEnd(test: TestCase, result: TestResult, step: TestStep) {
		if (step.category !== 'expect') return;
		const k = this.key(test, result);
		this.expectsByAttempt.set(k, (this.expectsByAttempt.get(k) ?? 0) + 1);
	}

	onTestEnd(test: TestCase, result: TestResult) {
		if (result.status !== 'passed') return; // failures already fail the run; skips have nothing to check
		this.checked++;
		if ((this.expectsByAttempt.get(this.key(test, result)) ?? 0) === 0) {
			this.offenders.push(test.titlePath().slice(1).join(' › '));
		}
	}

	onEnd(): { status: FullResult['status'] } | undefined {
		if (this.offenders.length === 0) {
			console.log(`[zero-assertions] ${this.checked} passed test(s) checked, all made at least one assertion.`);
			return undefined;
		}
		console.error(`\n[zero-assertions] FAILED: ${this.offenders.length} test(s) passed without making any assertion:`);
		for (const name of this.offenders) console.error(`  - ${name}`);
		return { status: 'failed' };
	}

	printsToStdio() {
		return false;
	}
}
