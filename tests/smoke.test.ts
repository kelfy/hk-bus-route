import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('rejects malformed provider envelopes and accepts documented empty states offline', () => {
  const result = execFileSync('python3', ['scripts/test_api_validate.py', '-v'], { encoding: 'utf8', stdio: 'pipe' });
  expect(result).toContain('No fixtures changed');
  expect(result).toContain('Saved validated fixtures'); // a failed unittest throws above.
});
