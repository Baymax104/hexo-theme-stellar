/**
 * tags v1 | https://github.com/xaoxuu/hexo-theme-stellar/
 */

hexo.extend.generator.register('tags', function (locals) {
  const mergedLocals = hexo.theme.config.topic?.getMergedLocals?.(hexo, locals)
  const tags = mergedLocals?.tags || locals.tags
  if (tags && tags.length > 0) {
    return {
      path: hexo.config.tag_dir + '/index.html',
      layout: ['tags'],
      data: {
        posts: mergedLocals?.posts || locals.posts,
        tags
      }
    }
  } else {
    return {}
  }
})
