import { CardError } from "./errors.js";
import { cards, fields } from "./fields.js";
import { themes } from "./upstream/themes.js";

const usernamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
const hexPattern = /^#?(?:[a-f\d]{3}|[a-f\d]{4}|[a-f\d]{6}|[a-f\d]{8})$/i;
const invalidXml = /[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/u;
const layouts = { normal: 5, compact: 6, donut: 5, "donut-vertical": 6, pie: 6 };

export const CACHE_TTL = { default: 36_000, min: 14_400, max: 864_000 };

function invalid(key) {
  throw new CardError(400, "Invalid " + key);
}

function single(params, key) {
  const values = params.getAll(key);
  if (values.length > 1) invalid(key);
  return values[0];
}

function text(params, key, maxLength) {
  const value = single(params, key);
  if (value === undefined) return;
  if ([...value].length > maxLength || invalidXml.test(value)) invalid(key);
  return value.trim().replace(/\s+/gu, " ") || undefined;
}

function integer(params, key, fallback, min, max) {
  const value = single(params, key);
  if (value === undefined) return fallback;
  if (!/^\d{1,12}$/.test(value)) invalid(key);
  return Math.min(max, Math.max(min, Number(value)));
}

function flag(params, key) {
  const value = single(params, key)?.toLowerCase();
  if (value === undefined || value === "false" || value === "0") return false;
  if (value === "true" || value === "1") return true;
  invalid(key);
}

function fieldList(params, key, fallback) {
  const value = single(params, key);
  if (value === undefined) return fallback;
  if (value.trim() === "*") return Object.keys(fields);
  if (value.trim() === "none" || value.trim() === "") return [];
  const names = value.split(",").map((name) => name.trim());
  if (names.some((name) => !Object.hasOwn(fields, name))) invalid(key);
  return [...new Set(names)];
}

function hex(value) {
  return typeof value === "string" && hexPattern.test(value) ? "#" + value.replace(/^#/, "") : undefined;
}

function background(value) {
  if (!value?.includes(",")) return hex(value);
  const [angle, ...stops] = value.split(",");
  if (!/^-?\d{1,3}(?:\.\d{1,3})?$/.test(angle) || stops.length < 2 || stops.length > 8) return;
  const colors = stops.map(hex);
  if (colors.every(Boolean)) return { angle: Number(angle), colors };
}

// Adapted from GitHub Readme Stats: explicit colors override theme colors and defaults.
function cardColors(params) {
  const name = single(params, "theme");
  const fallback = themes.default;
  const theme = Object.hasOwn(themes, name) ? themes[name] : fallback;
  return {
    title: hex(single(params, "title_color")) ?? hex(theme.title_color) ?? hex(fallback.title_color),
    text: hex(single(params, "text_color")) ?? hex(theme.text_color) ?? hex(fallback.text_color),
    background: background(single(params, "bg_color")) ?? background(theme.bg_color) ?? hex(fallback.bg_color),
    border: hex(single(params, "border_color")) ?? hex(theme.border_color) ?? hex(fallback.border_color),
  };
}

export function parseOptions(type, params) {
  const card = cards[type];
  const username = text(params, "username", 39);
  if (card.layout && !username) throw new CardError(400, "username is required");
  if (username && !usernamePattern.test(username)) invalid("username");

  const layout = single(params, "layout") ?? card.layout;
  if (layout !== undefined && !Object.hasOwn(layouts, layout)) invalid("layout");
  const selected = fieldList(params, "show_fields", card.fields);
  const hidden = new Set(fieldList(params, "hide_fields", []));
  const values = Object.entries(fields).map(([key, [label, fallback]]) => [
    key, { label, value: text(params, key, 160) ?? fallback },
  ]);
  const byKey = new Map(values);

  return {
    username,
    layout: card.layout ? layout : undefined,
    langsCount: integer(params, "langs_count", layouts[layout], 1, 20),
    title: text(params, "custom_title", 120) ?? card.title,
    hideTitle: flag(params, "hide_title"),
    hideBorder: flag(params, "hide_border"),
    colors: cardColors(params),
    fields: selected.filter((key) => !hidden.has(key)).map((key) => ({ key, ...byKey.get(key) })),
    cacheSeconds: integer(params, "cache_seconds", CACHE_TTL.default, CACHE_TTL.min, CACHE_TTL.max),
  };
}
