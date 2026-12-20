import test from 'node:test';
import { openGame, playChase, previewGame } from './game.mjs';

test('a self-hosted game can pause, finish and reload a saved chase', { timeout: 90_000 }, async (t) => {
  const page = await openGame(t, await previewGame(t));
  await playChase(page);
});
