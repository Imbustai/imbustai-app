// Reads a numpy .npz (a zip of .npy files) in the browser or in Node, with
// no dependency: the zip directory by hand, DEFLATE by DecompressionStream.

export type NpyData = Float32Array | Float64Array | Int8Array | Int16Array | Int32Array | string[];

export interface Npy {
  shape: number[];
  data: NpyData;
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function parseNpy(b: Uint8Array): Npy {
  if (b[0] !== 0x93 || String.fromCharCode(...b.subarray(1, 6)) !== 'NUMPY') throw new Error('npy: bad magic');
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const major = b[6];
  const start = major === 1 ? 10 : 12;
  const length = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const header = new TextDecoder('latin1').decode(b.subarray(start, start + length));
  const descr = /'descr':\s*'([^']+)'/.exec(header)?.[1];
  if (!descr || /'fortran_order':\s*True/.test(header)) throw new Error(`npy: unsupported header ${header}`);
  const shape = (/'shape':\s*\(([^)]*)\)/.exec(header)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number);
  const body = b.slice(start + length); // a copy, aligned for typed arrays
  const count = shape.reduce((a, n) => a * n, 1);
  switch (descr) {
    case '<f4':
      return { shape, data: new Float32Array(body.buffer, 0, count) };
    case '<f8':
      return { shape, data: new Float64Array(body.buffer, 0, count) };
    case '|i1':
      return { shape, data: new Int8Array(body.buffer, 0, count) };
    case '<i2':
      return { shape, data: new Int16Array(body.buffer, 0, count) };
    case '<i4':
      return { shape, data: new Int32Array(body.buffer, 0, count) };
    case '<i8': {
      const wide = new BigInt64Array(body.buffer, 0, count);
      return { shape, data: Int32Array.from(wide, (v) => Number(v)) };
    }
    default: {
      const unicode = /^<U(\d+)$/.exec(descr);
      if (!unicode) throw new Error(`npy: unsupported dtype ${descr}`);
      const width = Number(unicode[1]);
      const words = new Uint32Array(body.buffer, 0, count * width);
      const strings: string[] = [];
      for (let i = 0; i < count; i++) {
        let s = '';
        for (let j = 0; j < width; j++) {
          const c = words[i * width + j];
          if (c) s += String.fromCodePoint(c);
        }
        strings.push(s);
      }
      return { shape, data: strings };
    }
  }
}

/** Every array in an .npz, by name (without «.npy»). */
export async function readNpz(buffer: ArrayBuffer): Promise<Record<string, Npy>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('npz: not a zip file');
  let count = view.getUint16(end + 10, true);
  let directory = view.getUint32(end + 16, true);
  if ((count === 0xffff || directory === 0xffffffff) && view.getUint32(end - 20, true) === 0x07064b50) {
    const zip64 = Number(view.getBigUint64(end - 12, true));
    count = Number(view.getBigUint64(zip64 + 32, true));
    directory = Number(view.getBigUint64(zip64 + 48, true));
  }
  const out: Record<string, Npy> = {};
  let p = directory;
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('npz: broken central directory');
    const method = view.getUint16(p + 10, true);
    let packed = view.getUint32(p + 20, true);
    let size = view.getUint32(p + 24, true);
    const nameLength = view.getUint16(p + 28, true);
    const extraLength = view.getUint16(p + 30, true);
    const commentLength = view.getUint16(p + 32, true);
    let local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLength));
    // numpy writes zip64 entries: the real sizes and offset sit in an extra field.
    for (let e = p + 46 + nameLength; e + 4 <= p + 46 + nameLength + extraLength; ) {
      const id = view.getUint16(e, true);
      const length = view.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) (size = Number(view.getBigUint64(q, true))), (q += 8);
        if (packed === 0xffffffff) (packed = Number(view.getBigUint64(q, true))), (q += 8);
        if (local === 0xffffffff) local = Number(view.getBigUint64(q, true));
      }
      e += 4 + length;
    }
    p += 46 + nameLength + extraLength + commentLength;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = bytes.subarray(start, start + packed);
    if (method !== 0 && method !== 8) throw new Error(`npz: ${name} uses compression ${method}`);
    const data = method === 8 ? await inflateRaw(raw) : raw;
    if (data.length !== size) throw new Error(`npz: ${name} is ${data.length} bytes, expected ${size}`);
    out[name.replace(/\.npy$/, '')] = parseNpy(data);
  }
  return out;
}
