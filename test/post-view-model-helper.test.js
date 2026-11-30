"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pageViewModelsFor } = require("../scripts/lib/page-view-model-registry");
const { parseStellarConfig } = require("../scripts/lib/config-schema");
const { parsePageConfig } = require("../scripts/lib/content-config");

let postViewModel;
global.hexo = {
  extend: {
    helper: {
      register(name, helper) {
        if (name === "post_view_model") postViewModel = helper;
      }
    }
  }
};
require("../scripts/helpers/post_view_model");
const pageRegistry = pageViewModelsFor(global.hexo);

test("post_view_model returns the cached final model without rebuilding", () => {
  pageRegistry.resetPageViewModelRegistry();
  const sourcePage = { source: "_posts/post.md", path: "post/", _id: "source" };
  const listingPage = { source: "_posts/post.md", path: "post/", _id: "listing" };
  const viewModel = Object.freeze({
    collection: Object.freeze({ profile: "post" }),
    item: Object.freeze({ id: "post" }),
    render: Object.freeze({ listing: Object.freeze({ listed: true }) })
  });

  pageRegistry.setPageViewModel(sourcePage, viewModel);
  assert.equal(postViewModel(listingPage), viewModel);
});

test("post_view_model caches the first template-stage fallback build", () => {
  pageRegistry.resetPageViewModelRegistry();
  const source = "source/_posts/post.md";
  const page = {
    _id: "post",
    source,
    path: "post/index.html",
    permalink: "https://example.com/post/",
    title: "Post",
    layout: "post",
    content: "Content"
  };
  const input = Object.freeze({
    source,
    themeSource: "themes/stellar/_config.yml",
    stellarConfig: parseStellarConfig({ themeConfig: {}, siteConfig: {} }),
    siteConfig: { title: "Site", url: "https://example.com", language: "zh-CN" },
    runtimeData: {},
    frontMatter: parsePageConfig({ title: "Post" }, source),
    page: Object.freeze({ ...page })
  });
  pageRegistry.setProfileViewModelInput("post", page, input);

  const first = postViewModel(page);
  const second = postViewModel({ ...page, _id: "listing" });
  assert.equal(second, first);
  assert.equal(pageRegistry.getPageViewModel(page), first);
});

test("相关文章在模板阶段读取，并把 Topic 标签转换为插件查询接口", () => {
  const { attachPageViewModel, attachTemplateViewModel } = require("../scripts/filters/lib/page-view-model");
  let calls = 0;
  const tagQuery = { each() {}, length: 1 };
  const ctx = {
    locals: { get: () => ({ filter: predicate => { assert.equal(predicate({ name: "tag" }), true); return tagQuery; } }) },
    extend: { helper: { get: () => (options, data) => {
      calls++;
      assert.equal(data.tags, tagQuery);
      return { json: [{ title: "Related", path: "related/", excerpt: "Text" }] };
    } } }
  };
  const source = "source/_posts/post.md";
  const page = { _id: "post", source, path: "post/", permalink: "https://example.com/post/", title: "Post", layout: "post", content: "Content", tags: ["tag"] };
  const registry = pageViewModelsFor(ctx);
  registry.setProfileViewModelInput("post", page, {
    source, stellarConfig: parseStellarConfig({ themeConfig: { article: { related_posts_limit: 1 } } }),
    siteConfig: { title: "Site", url: "https://example.com" }, runtimeData: {},
    frontMatter: parsePageConfig({ title: "Post", tags: ["tag"] }, source), page: { ...page }
  });
  attachPageViewModel.call(ctx, page);
  assert.equal(calls, 0);
  attachTemplateViewModel.call(ctx, { page });
  assert.equal(calls, 1);
  assert.equal(registry.getPageViewModel(page).render.article.related.items[0].title, "Related");
});
