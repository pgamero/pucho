import { clone } from '../scene/model.js';
// Asset URLs are immutable strings: snapshots share them in memory until JSON export.
export class History {
  constructor(limit = 40) { this.limit = limit; this.past = []; this.future = []; }
  push(cfg) { this.past.push(clone(cfg)); if (this.past.length > this.limit) this.past.shift(); this.future = []; }
  undo(current) { if (!this.past.length) return null; this.future.push(clone(current)); return this.past.pop(); }
  redo(current) { if (!this.future.length) return null; this.past.push(clone(current)); return this.future.pop(); }
  clear() { this.past = []; this.future = []; }
}
