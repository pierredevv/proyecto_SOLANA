import { Buffer } from 'buffer';

// @solana/web3.js, @solana/spl-token and Anchor expect Node's global Buffer.
// Vite does not polyfill Node globals, so expose it before any of them load.
if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = Buffer;
}
