// The Hand in TypeScript, for previews in the browser: PenGPT (model.ts),
// the marks hand.py draws (hand.ts), and the page (sheet.ts). Prints are made
// by the Python package; this writes the same ink, without retakes.

export { Pen, strokes, type Ink } from './model';
export { readNpz } from './npz';
export { writeWords, bare } from './hand';
export { blocks, inkExtent, setSheet, sheetSvg, sheetStyle, DEFAULT_STYLE, PAPER, type Block, type SetLine, type SheetStyle } from './sheet';

/** Where the browser gets the model: the PenGPT release (Apache-2.0), 5.8 MB. */
export const PEN_MODEL_URL = 'https://github.com/greydanus/pengpt/releases/download/models-2026-11-16/hand.npz';
