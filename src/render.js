import { escapeXml, measure, wrap } from "./text.js";
import { cardFrame, FONT_SIZE, PADDING, SMALL_SIZE, TITLE_SIZE, TITLE_STEP } from "./upstream/card-frame.js";

const MAX_WIDTH = 520;
const AVATAR_SIZE = 132;
const AVATAR_WITH_LANGUAGES_SIZE = 212;
const AVATAR_GAP = 20;
const VALUE_SIZE = 16;
const VALUE_STEP = 19;
const BAR_HEIGHT = 8;
const CIRCLE_SIZE = 108;

function svgText(text, x, y, { css = "", end = false, available, fontSize = FONT_SIZE } = {}) {
  const fit = available && measure(text, fontSize) > available
    ? ' textLength="' + available + '" lengthAdjust="spacingAndGlyphs"'
    : "";
  return `<text x="${x}" y="${y}" class="${css}"${end ? ' text-anchor="end"' : ""}${fit}>${escapeXml(text)}</text>`;
}

function languageDistribution(data, count) {
  const languages = data.slice(0, count);
  const total = languages.reduce((sum, { size }) => sum + size, 0);
  return languages.map(({ name, color, size }) => {
    const share = size / total;
    return { name, color, share, percent: (share * 100).toFixed(2) + "%" };
  });
}

function legendItemWidth(lang) {
  return 26 + measure(lang.name, SMALL_SIZE) + measure(lang.percent, SMALL_SIZE);
}

function legendColumns(langs, columns) {
  const rows = Math.ceil(langs.length / columns);
  return Array.from({ length: columns }, (_, i) =>
    Math.max(0, ...langs.slice(i * rows, (i + 1) * rows).map(legendItemWidth)),
  );
}

function cardWidth(options, langs, avatarColumn) {
  let width = options.layout === "normal" ? 300 : 310;
  if (!options.hideTitle) width = Math.max(width, 2 * PADDING + measure(options.title, TITLE_SIZE));
  if (options.fields.length) {
    const fieldWidth = Math.max(...options.fields.map(({ label, value }) =>
      Math.max(measure(label, SMALL_SIZE), measure(value, VALUE_SIZE)),
    ));
    width = Math.max(width, 2 * PADDING + fieldWidth);
  }
  if (langs.length && options.layout !== "normal") {
    const sideBySide = options.layout === "donut";
    const preferred = legendColumns(langs, sideBySide ? 1 : 2).reduce((sum, size) => sum + size, 0);
    const innerWidth = preferred + (sideBySide ? CIRCLE_SIZE + 20 : 12);
    width = Math.max(width, 2 * PADDING + innerWidth);
  }
  return Math.min(MAX_WIDTH, Math.ceil(width)) + avatarColumn;
}

function legend(langs, x, y, width, columns) {
  const rows = Math.ceil(langs.length / columns);
  const step = 23;
  const gap = columns > 1 ? 12 : 0;
  const usableWidth = width - gap;
  const preferred = legendColumns(langs, columns);
  const preferredTotal = preferred.reduce((sum, size) => sum + size, 0);
  const columnWidths = preferred.map((size) => preferredTotal > usableWidth
    ? size * usableWidth / preferredTotal
    : size + (usableWidth - preferredTotal) / columns,
  );

  const body = langs.map((lang, i) => {
    const column = Math.floor(i / rows);
    const columnWidth = columnWidths[column];
    const dx = column === 0 ? x : x + columnWidths[0] + gap;
    const dy = y + (i % rows) * step + 12;
    const percentageWidth = measure(lang.percent, SMALL_SIZE);
    return `<g data-language="${escapeXml(lang.name)}">
      <circle cx="${dx + 5}" cy="${dy - 4}" r="5" fill="${lang.color}"/>
      ${svgText(lang.name, dx + 15, dy, { css: "legend label", fontSize: SMALL_SIZE, available: columnWidth - percentageWidth - 26 })}
      ${svgText(lang.percent, dx + columnWidth - 4, dy, { css: "legend", end: true })}
    </g>`;
  }).join("\n");
  return { body, height: rows * step };
}

function normalChart(langs, width, y) {
  const body = langs.map(({ name, color, share, percent }, i) => {
    const dy = y + i * 38;
    return `<g data-language="${escapeXml(name)}">
      ${svgText(name, PADDING, dy + 12, { css: "label", available: width - 68 })}
      ${svgText(percent, PADDING + width, dy + 12, { end: true })}
      <rect x="${PADDING}" y="${dy + 19}" width="${width}" height="${BAR_HEIGHT}" rx="4" fill="currentColor" opacity=".12"/>
      <rect x="${PADDING}" y="${dy + 19}" width="${width * share}" height="${BAR_HEIGHT}" rx="4" fill="${color}"/>
    </g>`;
  }).join("\n");
  return { body, height: 38 * langs.length - 8 };
}

function compactChart(langs, width, y) {
  let x = PADDING;
  const bars = langs.map(({ color, share }) => {
    const length = width * share;
    const bar = `<rect x="${x}" y="${y}" width="${length}" height="${BAR_HEIGHT}" fill="${color}"/>`;
    x += length;
    return bar;
  }).join("");
  const key = legend(langs, PADDING, y + 22, width, 2);
  return {
    body: `<defs><clipPath id="language-bar"><rect x="${PADDING}" y="${y}" width="${width}" height="${BAR_HEIGHT}" rx="4"/></clipPath></defs>
    <g clip-path="url(#language-bar)">${bars}</g>
    ${key.body}`,
    height: 22 + key.height - 5,
  };
}

function roundChart(langs, width, y, layout) {
  const sideBySide = layout === "donut";
  const keyWidth = sideBySide ? width - CIRCLE_SIZE - 20 : width;
  const keyRows = sideBySide ? langs.length : Math.ceil(langs.length / 2);
  const keyHeight = keyRows * 23;
  const cx = PADDING + (sideBySide ? CIRCLE_SIZE / 2 : width / 2);
  const cy = y + (sideBySide ? Math.max(CIRCLE_SIZE, keyHeight) : CIRCLE_SIZE) / 2;
  const radius = 45;
  let offset = 0;

  function point(fraction) {
    const angle = 2 * Math.PI * fraction - Math.PI / 2;
    return (cx + radius * Math.cos(angle)) + " " + (cy + radius * Math.sin(angle));
  }

  const chart = langs.map(({ share, color }) => {
    const start = offset;
    offset += share;
    if (layout !== "pie") {
      return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color}" stroke-width="14" pathLength="100" stroke-dasharray="${share * 100} 100" stroke-dashoffset="${-start * 100}" transform="rotate(-90 ${cx} ${cy})"/>`;
    }
    if (share === 1) return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}"/>`;
    return `<path d="M ${cx} ${cy} L ${point(start)} A ${radius} ${radius} 0 ${share > 0.5 ? 1 : 0} 1 ${point(offset)} Z" fill="${color}"/>`;
  }).join("\n");

  const legendY = sideBySide ? cy - keyHeight / 2 + 3 : y + CIRCLE_SIZE + 13;
  const legendX = sideBySide ? PADDING + CIRCLE_SIZE + 20 : PADDING;
  const key = legend(langs, legendX, legendY, keyWidth, sideBySide ? 1 : 2);
  return { body: chart + key.body, height: sideBySide ? Math.max(CIRCLE_SIZE, keyHeight) : CIRCLE_SIZE + 13 + key.height - 5 };
}

function profileSection(fields, width, y, minimumHeight) {
  const values = fields.map(({ value }) => wrap(value, width, VALUE_SIZE));
  const heights = values.map((lines) => 48 + VALUE_STEP * (lines.length - 1));
  const textHeight = heights.reduce((sum, height) => sum + height, 0) - 9;
  const height = Math.max(textHeight, minimumHeight);
  let baseline = y + Math.floor((height - textHeight) / 2) + 11;

  const body = fields.map(({ key, label }, i) => {
    const labelY = baseline;
    baseline += heights[i];
    return `<g data-field="${key}">
      ${svgText(label, PADDING, labelY, { css: "legend" })}
      ${values[i].map((line, lineNumber) => svgText(line, PADDING, labelY + VALUE_STEP * (lineNumber + 1), { css: "profile-value" })).join("")}
    </g>`;
  }).join("\n");

  return { body, height };
}

export function renderCard(options, data = [], artwork) {
  const avatar = options.showAvatar ? artwork : undefined;
  const langs = options.layout ? languageDistribution(data, options.langsCount) : [];
  const avatarSize = avatar ? (options.layout ? AVATAR_WITH_LANGUAGES_SIZE : AVATAR_SIZE) : 0;
  const avatarColumn = avatar ? avatarSize + AVATAR_GAP : 0;
  const width = cardWidth(options, langs, avatarColumn);
  const innerWidth = width - PADDING * 2;
  const contentWidth = innerWidth - avatarColumn;
  const titleLines = options.hideTitle ? [] : wrap(options.title, innerWidth, TITLE_SIZE);
  const bodyTop = titleLines.length ? 54 + (titleLines.length - 1) * TITLE_STEP : 22;
  let y = bodyTop;
  let body = "";

  if (options.fields.length) {
    const profile = profileSection(options.fields, contentWidth, y, options.layout ? 0 : avatarSize);
    body += profile.body;
    y += profile.height;
  }

  if (options.layout) {
    y += 10;
    body += `<path d="M ${PADDING} ${y} h ${contentWidth}" stroke="currentColor" stroke-opacity=".18"/>`;
    y += 26;
    body += svgText("Most Used Languages", PADDING, y, { css: "label" });
    y += 12;
    let chart;
    if (!langs.length) {
      chart = { height: 16, body: svgText("No public languages", PADDING, y + 12) };
    } else if (options.layout === "normal") {
      chart = normalChart(langs, contentWidth, y);
    } else if (options.layout === "compact") {
      chart = compactChart(langs, contentWidth, y);
    } else {
      chart = roundChart(langs, contentWidth, y, options.layout);
    }
    body += chart.body;
    y += chart.height;
  }

  if (avatar) {
    y = Math.max(y, bodyTop + avatarSize);
    const imageY = bodyTop + Math.floor((y - bodyTop - avatarSize) / 2);
    body += `<image data-avatar="true" x="${width - PADDING - avatarSize}" y="${imageY}" width="${avatarSize}" height="${avatarSize}" href="${avatar.data}"/>`;
  }

  const description = [
    ...options.fields.map(({ label, value }) => label + ": " + value),
    options.layout && (langs.length
      ? "Public repository languages: " + langs.map(({ name, percent }) => name + " " + percent).join(", ")
      : "No public languages"),
  ].filter(Boolean).join(". ") || options.title;

  return cardFrame({
    ...options, width, height: y + 18, titleLines, description, attribution: avatar?.attribution,
    body: `<g color="${options.colors.text}">${body}</g>`,
  });
}

export function renderError(message, colors) {
  return renderCard({ title: message, fields: [], colors });
}
