/* global hexo */
"use strict";

const { mergedLocals } = require("../lib/site-topic-posts");

hexo.extend.helper.register("blog_locals", function() {
  return mergedLocals(hexo, {
    posts: hexo.locals.get("posts"), pages: hexo.locals.get("pages"),
    categories: hexo.locals.get("categories"), tags: hexo.locals.get("tags")
  });
});
