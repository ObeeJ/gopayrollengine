import "@testing-library/jest-dom";
import { webcrypto } from "node:crypto";
import { TextDecoder, TextEncoder } from "node:util";

// jsdom lacks TextEncoder (browsers have it); the password byte-length rule needs it.
Object.assign(globalThis, { TextEncoder, TextDecoder });

// jsdom has no crypto.randomUUID / matchMedia / clipboard; give tests a stable stand-in.
if (!globalThis.crypto?.randomUUID) Object.defineProperty(globalThis, "crypto", { value: webcrypto });

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  window.sessionStorage.clear();
  window.localStorage.clear();
});
