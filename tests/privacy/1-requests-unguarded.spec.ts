import { test } from './helpers';
import { wholeVisitSendsNothing } from './journey';

// Workers do not tell the page when the policy stops them. Without the policy every try
// gets as far as the witness, so this shows the code does not even attempt to send.
test('1. the code tries to send nothing even when no header would stop it', async ({ page, witness }) => {
  test.setTimeout(300_000);
  witness.dropPolicy = true;
  await wholeVisitSendsNothing(page, witness);
});
