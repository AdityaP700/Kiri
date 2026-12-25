import { test } from './helpers';
import { wholeVisitSendsNothing } from './journey';

test('1. a whole visit only GETs files from our own site', async ({ page, witness }) => {
  test.setTimeout(300_000);
  await wholeVisitSendsNothing(page, witness);
});
