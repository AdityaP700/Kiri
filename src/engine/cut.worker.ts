import { buffersOf, cutSheets, type Cut, type CutRequest } from './cut';

// Shrinks large photos and works out the shapes of the paper away from the page, so nothing stutters.

export type CutterAsk =
  | { id: number; do: 'cut'; request: CutRequest }
  | { id: number; do: 'open'; file: Blob; options: ImageBitmapOptions };
export type CutterAnswer = { id: number; cut: Cut } | { id: number; bitmap: ImageBitmap } | { id: number; error: string };

const say = (answer: CutterAnswer, transfer: Transferable[] = []) => self.postMessage(answer, { transfer });

self.onmessage = async ({ data }: MessageEvent<CutterAsk>) => {
  try {
    if (data.do === 'cut') { const cut = cutSheets(data.request); say({ id: data.id, cut }, buffersOf(cut)); }
    else { const bitmap = await createImageBitmap(data.file, data.options); say({ id: data.id, bitmap }, [bitmap]); }
  } catch (e) { say({ id: data.id, error: e instanceof Error ? e.message : String(e) }); }
};
