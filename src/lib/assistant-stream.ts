const OPEN_TAG = "<think>";
const CLOSE_TAG = "</think>";

export class ThinkFilter {
  private buffer = "";
  private inThink = false;

  push(delta: string) {
    this.buffer += delta;
    let output = "";

    while (this.buffer) {
      if (this.inThink) {
        const close = this.buffer.indexOf(CLOSE_TAG);
        if (close === -1) {
          this.buffer = this.buffer.slice(-CLOSE_TAG.length + 1);
          break;
        }
        this.buffer = this.buffer.slice(close + CLOSE_TAG.length);
        this.inThink = false;
        continue;
      }

      const open = this.buffer.indexOf(OPEN_TAG);
      if (open !== -1) {
        output += this.buffer.slice(0, open);
        this.buffer = this.buffer.slice(open + OPEN_TAG.length);
        this.inThink = true;
        continue;
      }

      let safeLength = this.buffer.length;
      for (let length = 1; length < OPEN_TAG.length && length <= this.buffer.length; length += 1) {
        if (OPEN_TAG.startsWith(this.buffer.slice(-length))) {
          safeLength = this.buffer.length - length;
          break;
        }
      }
      output += this.buffer.slice(0, safeLength);
      this.buffer = this.buffer.slice(safeLength);
      break;
    }

    return output;
  }

  finish() {
    if (this.inThink) {
      this.buffer = "";
      return "";
    }
    const output = this.buffer;
    this.buffer = "";
    return output;
  }
}
