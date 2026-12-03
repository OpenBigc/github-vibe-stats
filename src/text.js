const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function escapeXml(value) {
  return value
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu, "\ufffd")
    .replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
    })[character]);
}

function em(segment) {
  if (/^[\sijlI.,:;!|']$/.test(segment)) return 0.43;
  if (/^[mwMW@%&]$/.test(segment)) return 1;
  if (/^[a-z0-9]$/.test(segment)) return 0.64;
  if (/^[\x20-\x7e]$/.test(segment)) return 0.78;
  return 1.25;
}

export function measure(text, fontSize) {
  let width = 0;
  for (const { segment } of graphemes.segment(text)) width += em(segment) * fontSize;
  return width;
}

export function wrap(text, width, fontSize) {
  const lines = [];
  let line = "";
  let lineWidth = 0;
  const space = measure(" ", fontSize);

  for (const word of text.split(" ")) {
    const wordWidth = measure(word, fontSize);
    if (line && lineWidth + space + wordWidth <= width) {
      line += " " + word;
      lineWidth += space + wordWidth;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    lineWidth = 0;
    for (const { segment } of graphemes.segment(word)) {
      const segmentWidth = em(segment) * fontSize;
      if (line && lineWidth + segmentWidth > width) {
        lines.push(line);
        line = "";
        lineWidth = 0;
      }
      line += segment;
      lineWidth += segmentWidth;
    }
  }
  if (line) lines.push(line);
  return lines;
}
