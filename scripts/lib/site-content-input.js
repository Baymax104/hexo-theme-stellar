"use strict";

// Baymax fork 的已发布内容契约：只转换输入，不改写用户维护的源文件。
function commonInput(raw) {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const value = structuredClone(raw);
  for (const region of ["leftbar", "rightbar"]) {
    if (typeof value[region] === "string" || value[region] === null) {
      value[region] = { widgets: (value[region] || "").split(",").map(item => item.trim()).filter(Boolean) };
    }
  }
  if (value.menu_id !== undefined) {
    value.active_menu ??= value.menu_id;
    delete value.menu_id;
  }
  for (const field of ["license", "share"]) {
    if (value[field] === undefined) continue;
    value.footer ||= {};
    value.footer[field] ??= value[field];
    delete value[field];
  }
  if (value.repo !== undefined) {
    value.source ||= {};
    value.source.repository ??= value.repo;
    delete value.repo;
  }
  if (typeof value.comments === "boolean") value.comments = { enabled: value.comments };
  return value;
}

function pageInput(raw, source = "") {
  if (!String(source).replace(/\\/g, "/").startsWith("source/")) return raw;
  const value = commonInput(raw);
  if (value == null || typeof value !== "object" || Array.isArray(value)) return value;
  if (typeof value.banner === "string") {
    value.cover ??= value.banner;
    value.banner = {};
  }
  if (value.banner_info && typeof value.banner_info === "object") {
    value.banner = {
      avatar: value.banner_info.avatar,
      headline: value.banner_info.title,
      tagline: value.banner_info.subtitle,
      ...value.banner
    };
    for (const key of Object.keys(value.banner)) if (value.banner[key] === undefined) delete value.banner[key];
    delete value.banner_info;
  }
  if (value.indexing !== undefined) {
    value.visibility = { searchable: value.indexing !== false, ...value.visibility };
    delete value.indexing;
  }
  return value;
}

module.exports = { pageInput };
