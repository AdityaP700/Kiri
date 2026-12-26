'use client';
import { news } from '@/content/words';
import { MakeDrawing, SendDrawing } from './shapes';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

// Drop, Make, Send. Dashed while there is nothing to do there yet.
// The tray goes into place A and the sending into place B; both come next.

/** On a wide screen the places lie beside the box. */
export function Places() {
  return (
    <>
      <div className="place place-a" data-testid="place-make"><p className="big">Make</p><MakeDrawing /></div>
      <div className="place place-b" data-testid="place-send"><p className="big">Send</p><SendDrawing /></div>
    </>
  );
}

/** On a phone they are three panels at the bottom. */
export function Strip({ onChoose }: { onChoose: () => void }) {
  const mine = useShoebox(s => s.photo === 'mine'), working = useShoebox(s => !!s.job), opened = useShoebox(s => s.opened);
  const current = !mine || working;
  const notYet = () => {
    const words = !mine ? news.photoFirst : !opened ? news.openFirst : news.later;
    // The same words twice are only read out if the text really changed.
    shoebox.store.send({ do: 'news', news: '' });
    requestAnimationFrame(() => shoebox.store.send({ do: 'news', news: words }));
  };
  return (
    <nav className="strip" aria-label="Steps">
      <button type="button" className="panel" aria-current={current ? 'step' : undefined} aria-disabled={working} onClick={() => { if (!working) onChoose(); }}>Drop</button>
      <button type="button" className="panel" aria-disabled="true" onClick={notYet}>Make</button>
      <button type="button" className="panel" aria-disabled="true" onClick={notYet}>Send</button>
    </nav>
  );
}
