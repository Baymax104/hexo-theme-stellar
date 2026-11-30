/* global hexo */
"use strict";

const { buildPostViewModelFromData, buildTopicViewModelFromData } = require("../filters/lib/page-view-model");
const { pageViewModelsFor } = require("../lib/page-view-model-registry");

function forListing(model) {
  if (model.collection.profile !== "topic") return model;
  const prefix = model.collection.identity.headline || model.collection.identity.name;
  return {
    ...model,
    render: { ...model.render, listing: { ...model.render.listing, title: `${prefix}-${model.item.title}` } }
  };
}

hexo.extend.helper.register("post_view_model", function(post) {
  const cached = pageViewModelsFor(hexo).getPageViewModel(post);
  if (cached) return forListing(cached);
  const input = pageViewModelsFor(hexo).getPostViewModelInput(post);
  if (input) {
    const viewModel = buildPostViewModelFromData(post, input, { relatedItems: pageViewModelsFor(hexo).getRelatedItems(post) });
    pageViewModelsFor(hexo).setPageViewModel(post, viewModel);
    return forListing(viewModel);
  }
  const topicInput = pageViewModelsFor(hexo).getTopicViewModelInput(post);
  if (topicInput) {
    const viewModel = buildTopicViewModelFromData(post, topicInput, {
      base: pageViewModelsFor(hexo).getTopicViewModelBase(post),
      relatedItems: pageViewModelsFor(hexo).getRelatedItems(post)
    });
    pageViewModelsFor(hexo).setPageViewModel(post, viewModel);
    return forListing(viewModel);
  }
  throw new Error(`Stellar v2: Post ${post?.source || post?.path || "<unknown>"} 缺少列表 ViewModel 输入`);
});
