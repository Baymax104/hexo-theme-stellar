"use strict";

const { slugize } = require("hexo-util");
const { pageViewModelsFor } = require("./page-view-model-registry");
const registeredGenerators = new WeakMap();

function items(collection) {
  return Array.isArray(collection) ? collection : collection?.toArray?.() || collection?.data || [];
}

function collection(reference, entries) {
  return Reflect.construct(reference.constructor, [entries]);
}

function termPath(config, kind, names) {
  const map = config[`${kind}_map`] || {};
  const base = config[`${kind}_dir`] || (kind === "category" ? "categories" : "tags");
  return `${base.replace(/\/$/, "")}/${names.map(name => slugize(map[name] || name, { transform: config.filename_case })).join("/")}/`;
}

function categoryTerms(raw, config) {
  const values = Array.isArray(raw) ? raw : raw ? [raw] : [];
  if (values.every(value => value?.path)) return values;
  const chains = values.some(Array.isArray) ? values : [values];
  const terms = new Map();
  for (const chain of chains) {
    const names = (Array.isArray(chain) ? chain : [chain]).map(value => typeof value === "string" ? value : value?.name).filter(Boolean);
    names.forEach((name, index) => {
      const path = termPath(config, "category", names.slice(0, index + 1));
      terms.set(path, { name, path, slug: path.split("/").at(-2) });
    });
  }
  return [...terms.values()];
}

function tagTerms(raw, config) {
  return (typeof raw === "string" ? [raw] : items(raw)).map(value => typeof value === "string" ? { name: value, path: termPath(config, "tag", [value]) } : value);
}

function topicProjection(page, config) {
  return Object.assign({}, page, {
    link: page.path,
    categories: categoryTerms(page.categories, config),
    tags: tagTerms(page.tags, config)
  });
}

function selectedTopicPage(data, id, pagePath) {
  const project = data[`topic/${id}`];
  if (!Array.isArray(project?.tree)) {
    return project && ["published", "sort", "title"].some(key => Object.hasOwn(project, key)) ? false : null;
  }
  const base = project.path || `/topic/${id}/`;
  const key = `/${pagePath.replace(/(?:\/index)?\.html$/, "").replace(/\/$/, "")}`;
  return project.tree.some(member => key === `${base}${member}`.replace(/\/$/, ""));
}

function topicPosts(ctx, locals) {
  const data = ctx.locals.get("data");
  const registry = pageViewModelsFor(ctx);
  const selected = items(locals.pages).filter(page => {
    const id = registry.getPageConfig(page)?.collection?.id;
    if (!id || registry.getPageConfig(page)?.collection?.profile !== "topic") return false;
    return selectedTopicPage(data, id, page.path) === true;
  });
  return selected.map(page => {
    const post = topicProjection(page, ctx.config);
    const id = registry.getPageConfig(page).collection.id;
    post.title = `${data[`topic/${id}`].title || data[`topic/${id}`].name}-${page.title}`;
    post.layout = "post";
    return post;
  });
}

function mergeTaxonomy(ctx, locals, extra, kind) {
  const groups = new Map(items(locals[kind]).map(term => [term.path, Object.assign({}, term, { posts: term.posts })]));
  for (const post of extra) for (const term of post[kind]) {
    const previous = groups.get(term.path);
    const entries = items(previous?.posts).slice();
    if (!entries.some(entry => entry.path === post.path)) entries.push(post);
    groups.set(term.path, Object.assign({}, previous || term, { posts: collection(locals.posts, entries), length: entries.length }));
  }
  if (kind === "categories") {
    for (const term of groups.values()) term._id ||= term.path;
    for (const term of groups.values()) {
      const parentPath = term.path.replace(/[^/]+\/$/, "");
      if (!term.parent && groups.has(parentPath)) term.parent = groups.get(parentPath)._id;
    }
  }
  return collection(locals[kind], [...groups.values()]);
}

function mergedLocals(ctx, locals) {
  const extra = topicPosts(ctx, locals);
  const entries = items(locals.posts).slice();
  const paths = new Set(entries.map(post => post.path));
  for (const post of extra) if (!paths.has(post.path)) { entries.push(post); paths.add(post.path); }
  entries.sort((a, b) => (b.sticky || 0) - (a.sticky || 0) || Number(b.date) - Number(a.date));
  return { ...locals, posts: collection(locals.posts, entries), categories: mergeTaxonomy(ctx, locals, extra, "categories"), tags: mergeTaxonomy(ctx, locals, extra, "tags") };
}

function registerGenerators(ctx) {
  if (!registeredGenerators.has(ctx)) registeredGenerators.set(ctx, new Map());
  const registered = registeredGenerators.get(ctx);
  for (const name of ["index", "category", "tag"]) {
    const original = ctx.extend.generator.get(name);
    if (!original || original === registered.get(name)) continue;
    const wrapped = function(locals) { return original.call(this, mergedLocals(this, locals)); };
    ctx.extend.generator.register(name, wrapped);
    // Hexo register() 会用 Promise.method 包装函数，记录实际注册结果以保持幂等。
    registered.set(name, ctx.extend.generator.get(name));
  }
}

module.exports = { categoryTerms, tagTerms, topicProjection, selectedTopicPage, topicPosts, mergedLocals, registerGenerators };
