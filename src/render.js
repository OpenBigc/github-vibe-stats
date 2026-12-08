import { escapeXml, measure, wrap } from "./text.js";
import { cardFrame, FONT_SIZE, PADDING, SMALL_SIZE, TITLE_SIZE, TITLE_STEP } from "./upstream/card-frame.js";
import { calculateRank } from "./upstream/rank.js";
import { activityIcons } from "./upstream/activity-icons.js";

const MAX_WIDTH = 520;
const AVATAR_SIZE = 132;
const AVATAR_WITH_LANGUAGES_SIZE = 212;
const AVATAR_GAP = 20;
const VALUE_SIZE = 16;
const VALUE_STEP = 19;
const BAR_HEIGHT = 8;
const CIRCLE_SIZE = 108;
const PROFILE_WIDTH = 832;
const PROFILE_AVATAR_SIZE = 267;
const ACTIVITY_FIELDS = [
  ["stars", "Stars earned"],
  ["commits", "Commits (last year)"],
  ["prs", "Pull requests"],
  ["issues", "Issues"],
  ["contributedTo", "Contributed to (last year)"],
];

function svgText(text, x, y, { css = "", end = false, available, fontSize = FONT_SIZE, weight, color } = {}) {
  const fit = available && measure(text, fontSize) > available
    ? ' textLength="' + available + '" lengthAdjust="spacingAndGlyphs"'
    : "";
  const emphasis = `${weight ? ` font-weight="${weight}"` : ""}${color ? ` fill="${color}"` : ""}`;
  return `<text x="${x}" y="${y}" class="${css}" font-size="${fontSize}"${emphasis}${end ? ' text-anchor="end"' : ""}${fit}>${escapeXml(text)}</text>`;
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

function legendColumns(langs, columns, rowMajor = false) {
  const rows = Math.ceil(langs.length / columns);
  const widths = Array(columns).fill(0);
  langs.forEach((lang, i) => {
    const column = rowMajor ? i % columns : Math.floor(i / rows);
    widths[column] = Math.max(widths[column], legendItemWidth(lang));
  });
  return widths;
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

function legend(langs, x, y, width, columns, step = 23, rowMajor = false) {
  const rows = Math.ceil(langs.length / columns);
  const gap = 12;
  const usableWidth = width - (columns - 1) * gap;
  const preferred = legendColumns(langs, columns, rowMajor);
  const preferredTotal = preferred.reduce((sum, size) => sum + size, 0);
  const columnWidths = preferred.map((size) => preferredTotal > usableWidth
    ? size * usableWidth / preferredTotal
    : size + (usableWidth - preferredTotal) / columns,
  );

  const columnStarts = [x];
  for (let i = 1; i < columns; i++) columnStarts.push(columnStarts[i - 1] + columnWidths[i - 1] + gap);
  const body = langs.map((lang, i) => {
    const column = rowMajor ? i % columns : Math.floor(i / rows);
    const row = rowMajor ? Math.floor(i / columns) : i % rows;
    const columnWidth = columnWidths[column];
    const dx = columnStarts[column];
    const dy = y + row * step + 12;
    const percentageWidth = measure(lang.percent, SMALL_SIZE);
    return `<g data-language="${escapeXml(lang.name)}">
      <circle cx="${dx + 5}" cy="${dy - 4}" r="5" fill="${lang.color}"/>
      ${svgText(lang.name, dx + 15, dy, { css: "legend label", fontSize: SMALL_SIZE, available: columnWidth - percentageWidth - 26 })}
      ${svgText(lang.percent, dx + columnWidth - 4, dy, { css: "legend", fontSize: SMALL_SIZE, end: true })}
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

function compactChart(langs, width, y, wide) {
  let x = PADDING;
  const bars = langs.map(({ color, share }) => {
    const length = width * share;
    const bar = `<rect x="${x}" y="${y}" width="${length}" height="${BAR_HEIGHT}" fill="${color}"/>`;
    x += length;
    return bar;
  }).join("");
  const legendOffset = wide ? 18 : 22;
  const key = legend(langs, PADDING, y + legendOffset, width, wide ? 3 : 2, wide ? 20 : 23, wide);
  return {
    body: `<defs><clipPath id="language-bar"><rect x="${PADDING}" y="${y}" width="${width}" height="${BAR_HEIGHT}" rx="4"/></clipPath></defs>
    <g clip-path="url(#language-bar)">${bars}</g>
    ${key.body}`,
    height: legendOffset + key.height - 5,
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

function profileSection(fields, width, y, minimumHeight, { x = PADDING, labelColor } = {}) {
  const values = fields.map(({ value }) => wrap(value, width, VALUE_SIZE));
  const heights = values.map((lines) => 48 + VALUE_STEP * (lines.length - 1));
  const textHeight = heights.reduce((sum, height) => sum + height, 0) - 9;
  const height = Math.max(textHeight, minimumHeight);
  const labelStyle = labelColor
    ? { fontSize: 14, weight: 700, color: labelColor, available: width }
    : { fontSize: SMALL_SIZE, weight: 600 };
  let baseline = y + Math.floor((height - textHeight) / 2) + 11;

  const body = fields.map(({ key, label }, i) => {
    const labelY = baseline;
    baseline += heights[i];
    return `<g data-field="${key}">
      ${svgText(label, x, labelY, labelStyle)}
      ${values[i].map((line, lineNumber) => svgText(line, x, labelY + VALUE_STEP * (lineNumber + 1), { fontSize: VALUE_SIZE, weight: 700 })).join("")}
    </g>`;
  }).join("\n");

  return { body, height };
}

function activitySection(activity, rank, y, colors) {
  const rankX = 294;
  const rankY = y + 64;
  const rankRadius = 32;
  const circumference = 2 * Math.PI * rankRadius;
  const rows = ACTIVITY_FIELDS.map(([key, label], i) => {
    const baseline = y + 25 + i * 22;
    return `<g data-stat="${key}"><path aria-hidden="true" fill="${colors.icon}" fill-rule="evenodd" d="${activityIcons[key]}" transform="translate(${PADDING} ${baseline - 12})"/>${svgText(label, PADDING + 25, baseline, { fontSize: 14, weight: 600 })}${svgText(String(activity[key]), 240, baseline, { fontSize: 14, weight: 700, end: true })}</g>`;
  }).join("\n");
  return `${rows}
    <g data-rank="${rank.level}">
      <circle cx="${rankX}" cy="${rankY}" r="${rankRadius}" fill="none" stroke="${colors.title}" stroke-opacity=".18" stroke-width="5"/>
      <circle cx="${rankX}" cy="${rankY}" r="${rankRadius}" fill="none" stroke="${colors.title}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${circumference * rank.progress / 100} ${circumference}"/>
      <text x="${rankX}" y="${rankY + 9}" font-size="26" font-weight="700" text-anchor="middle">${rank.level}</text>
      <text x="${rankX}" y="${rankY + 51}" font-size="${SMALL_SIZE}" text-anchor="middle">Rank</text>
    </g>
    <path d="M350 ${y + 4} v122" stroke="currentColor" stroke-opacity=".18"/>`;
}

export function renderCard(options, data = [], artwork, activity) {
  const avatar = options.showAvatar ? artwork : undefined;
  const langs = options.layout ? languageDistribution(data, options.langsCount) : [];
  let avatarSize = 0;
  if (avatar) avatarSize = activity ? PROFILE_AVATAR_SIZE : options.layout ? AVATAR_WITH_LANGUAGES_SIZE : AVATAR_SIZE;
  const avatarColumn = avatar ? avatarSize + (activity ? 0 : AVATAR_GAP) : 0;
  const width = activity ? PROFILE_WIDTH : cardWidth(options, langs, avatarColumn);
  const innerWidth = width - PADDING * 2;
  const contentWidth = innerWidth - avatarColumn + (avatar && activity ? PADDING : 0);
  const titleLines = options.hideTitle ? [] : wrap(options.title, innerWidth, TITLE_SIZE);
  const bodyTop = titleLines.length ? 54 + (titleLines.length - 1) * TITLE_STEP : 22;
  let y = bodyTop;
  let body = "";
  const rank = activity ? calculateRank(activity) : undefined;

  if (activity) {
    const fieldsX = 377;
    const fields = profileSection(options.fields, PADDING + contentWidth - fieldsX, y + 14, 0, {
      x: fieldsX, labelColor: options.colors.title,
    });
    body = activitySection(activity, rank, y, options.colors) + fields.body;
    y += Math.max(134, 14 + fields.height);
  } else if (options.fields.length) {
    const profile = profileSection(options.fields, contentWidth, y, options.layout ? 0 : avatarSize);
    body += profile.body;
    y += profile.height;
  }

  if (options.layout) {
    y += 10;
    body += `<path d="M ${PADDING} ${y} h ${contentWidth}" stroke="currentColor" stroke-opacity=".18"/>`;
    y += 26;
    const heading = activity ? { fontSize: TITLE_SIZE, weight: 700, color: options.colors.title } : { css: "label" };
    body += svgText("Most Used Languages", PADDING, y, heading);
    y += 12;
    let chart;
    if (!langs.length) {
      chart = { height: 16, body: svgText("No public languages", PADDING, y + 12) };
    } else if (options.layout === "normal") {
      chart = normalChart(langs, contentWidth, y);
    } else if (options.layout === "compact") {
      chart = compactChart(langs, contentWidth, y, Boolean(activity));
    } else {
      chart = roundChart(langs, contentWidth, y, options.layout);
    }
    body += chart.body;
    y += chart.height;
  }

  if (avatar) {
    const top = activity ? bodyTop - 16 : bodyTop;
    const innerBottom = activity ? 15 : 0;
    y = Math.max(y, top + avatarSize - innerBottom);
    const imageY = top + Math.floor((y + innerBottom - top - avatarSize) / 2);
    const imageX = width - (activity ? 0 : PADDING) - avatarSize;
    body += `<image data-avatar="true" x="${imageX}" y="${imageY}" width="${avatarSize}" height="${avatarSize}" href="${avatar.data}"/>`;
  }

  const description = [
    ...(activity ? [...ACTIVITY_FIELDS.map(([key, label]) => label + ": " + activity[key]), "Rank: " + rank.level] : []),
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
