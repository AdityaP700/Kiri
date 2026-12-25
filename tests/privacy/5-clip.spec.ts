import { addPhoto, edit, expect, expectOnlyDesignKept, fixture, heardProblems, makeClip, openBox, openPage, photoTracesIn, test } from './helpers';

test('5. the clip holds no hidden details, file name or location', async ({ page, witness, heard }) => {
  test.setTimeout(300_000);
  const photo = fixture('green'), message = 'Clip words 7Q2ZK';
  expect(photoTracesIn(photo.buffer, photo), 'the photo does hold them').not.toEqual([]);
  await openPage(page);
  await addPhoto(page, photo);
  await openBox(page);
  await edit(page, message);
  const clip = await makeClip(page);
  const mp4 = clip.bytes.toString('latin1', 4, 8) === 'ftyp', webm = clip.bytes.readUInt32BE(0) === 0x1a45dfa3;
  expect(mp4 || webm, 'a real video').toBe(true);
  expect(clip.bytes.length).toBeGreaterThan(50_000);
  expect(photoTracesIn(clip.bytes, photo)).toEqual([]);
  expect(clip.bytes.includes(Buffer.from(message)), 'the message is drawn, not written into the file').toBe(false);
  expect(clip.name).toMatch(/^shoebox[\w-]*\.(mp4|webm)$/);
  expect(clip.name).not.toContain('7Q2ZK');
  // While we have a clip: making it kept nothing and said nothing either.
  await expectOnlyDesignKept(page, witness.own, message);
  expect(await heardProblems(heard, message)).toEqual([]);
});
