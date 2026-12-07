import { escapeXml } from "../text.js";

// Adapted from GitHub Readme Stats' Card.js (MIT). See LICENSE and README.md.
export const PADDING = 25;
export const TITLE_SIZE = 18;
export const TITLE_STEP = 23;
export const FONT_SIZE = 13;
export const SMALL_SIZE = 12;

function backgroundFill(background) {
  if (typeof background === "string") return { fill: background, defs: "" };
  const { colors, angle } = background;
  const stops = colors.map((color, i) =>
    '<stop offset="' + (100 * i / (colors.length - 1)) + '%" stop-color="' + color + '"/>',
  ).join("");
  return {
    fill: "url(#background-gradient)",
    defs: '<defs><linearGradient id="background-gradient" gradientTransform="rotate(' +
      angle + ' .5 .5)">' + stops + '</linearGradient></defs>',
  };
}

export function cardFrame({ width, height, title, titleLines, hideBorder, colors, description, attribution, body }) {
  const { fill, defs } = backgroundFill(colors.background);
  const header = titleLines.map((line, i) =>
    '<text class="header" x="' + PADDING + '" y="' + (35 + TITLE_STEP * i) + '">' + escapeXml(line) + '</text>',
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="card-title card-description">
  <title id="card-title">${escapeXml(title)}</title>
  <desc id="card-description">${escapeXml(description)}</desc>
${attribution ? "  <metadata>" + escapeXml(attribution) + "</metadata>\n" : ""}  <style>
    text { font: 400 ${FONT_SIZE}px 'Segoe UI', Ubuntu, sans-serif; fill: ${colors.text}; }
    .header { font-size: ${TITLE_SIZE}px; font-weight: 600; fill: ${colors.title}; }
    .label { font-weight: 600; }
    .legend { font-size: ${SMALL_SIZE}px; }
    .profile-value { font-size: 16px; font-weight: 600; }
    .rank { font-size: 26px; font-weight: 700; }
  </style>
${defs ? "  " + defs + "\n" : ""}  <rect x=".5" y=".5" rx="4.5" width="${width - 1}" height="${height - 1}" fill="${fill}" stroke="${colors.border}" stroke-opacity="${hideBorder ? 0 : 1}"/>
  ${header}
  ${body}
</svg>`;
}
