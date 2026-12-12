// jsdom has no layout engine; ProseMirror asks for rectangles when it
// scrolls the selection into view. Give it empty ones.
const rect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, toJSON() {} }) as DOMRect;
const rects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList;
for (const proto of [Element.prototype, Range.prototype, Text.prototype as unknown as Element]) {
  Object.assign(proto, { getClientRects: rects, getBoundingClientRect: rect });
}
document.elementFromPoint = () => null;

// jsdom doesn't implement <dialog>.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

// Browser APIs that CodeMirror and the theme code use and jsdom lacks.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
globalThis.IntersectionObserver ??= NoopObserver as unknown as typeof IntersectionObserver;
globalThis.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver;
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

// jsdom has no ClipboardEvent; ProseMirror's pasteText creates one.
if (typeof ClipboardEvent === "undefined") {
  class FakeClipboardEvent extends Event {
    clipboardData: DataTransfer | null;
    constructor(type: string, init: { clipboardData?: DataTransfer | null } = {}) {
      super(type);
      this.clipboardData = init.clipboardData ?? null;
    }
  }
  (globalThis as any).ClipboardEvent = FakeClipboardEvent;
}
