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
  for (const profile of ["wiki", "topic"]) {
    if (typeof value[profile] !== "string") continue;
    if (profile !== "topic" || !String(source).replace(/\\/g, "/").includes("_posts/")) {
      value.collection ??= { profile, id: value[profile] };
    }
    delete value[profile];
  }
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

function collectionInput(raw, source) {
  if (!String(source).replace(/\\/g, "/").startsWith("source/_data/")) return raw;
  const value = commonInput(raw);
  if (value == null || typeof value !== "object" || Array.isArray(value)) return value;
  const legacy = ["published", "sort", "tree", "base_dir", "order_by", "coverpage", "search", "title"].some(key => Object.hasOwn(raw, key));
  if (!legacy) return value;
  if (value.title !== undefined) {
    if (value.name) value.headline ??= value.title;
    else value.name = value.title;
    delete value.title;
  }
  if (typeof value.tags === "string") value.tags = [value.tags];
  if (value.base_dir || value.path) value.route = { path: value.base_dir || value.path, ...value.route };
  if (source.replace(/\\/g, "/").includes("wiki/") && value.tree != null) value.navigation = { tree: value.tree, ...value.navigation };
  if (value.order_by) {
    value.listing ||= {};
    value.listing.sort ??= { field: value.order_by.replace(/^-/, ""), direction: value.order_by.startsWith("-") ? "desc" : "asc" };
  }
  if (typeof value.coverpage === "boolean") value.hero = { enabled: value.coverpage, ...value.hero };
  if (value.search !== undefined) {
    value.leftbar ||= {};
    value.leftbar.brand = { search: value.search !== false, ...value.leftbar.brand };
  }
  for (const key of ["published", "sort", "tree", "base_dir", "path", "order_by", "coverpage", "search"]) delete value[key];
  return value;
}

function contentKind(kind, source, config) {
  return config?.collection?.profile === "topic" && /^(?:source\/)?topic\//.test(String(source).replace(/\\/g, "/")) ? "posts" : kind;
}

function publishedProjects(data, profile) {
  const entries = Object.entries(data).filter(([key, value]) => key.startsWith(`${profile}/`) && value && typeof value === "object");
  if (!entries.some(([, value]) => ["published", "sort", "tree", "base_dir", "title"].some(key => Object.hasOwn(value, key)))) return null;
  return entries.filter(([, value]) => value.published === true)
    .sort((left, right) => (right[1].sort || 0) - (left[1].sort || 0))
    .map(([key]) => key.slice(profile.length + 1));
}

module.exports = { pageInput, collectionInput, contentKind, publishedProjects };
