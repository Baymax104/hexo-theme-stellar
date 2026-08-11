/**
 * categories v1 | https://github.com/xaoxuu/hexo-theme-stellar/
 */

hexo.extend.generator.register('categories', function (locals) {
  const mergedLocals = hexo.theme.config.topic?.getMergedLocals?.(hexo, locals)
  const categories = mergedLocals?.categories || locals.categories
  if (categories && categories.length > 0) {
    return {
      path: hexo.config.category_dir + '/index.html',
      layout: ['categories'],
      data: {
        posts: mergedLocals?.posts || locals.posts,
        categories
      }
    }
  } else {
    return {}
  }
})
