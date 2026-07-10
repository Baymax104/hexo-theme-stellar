/**
 * topic.js v1 | https://github.com/xaoxuu/hexo-theme-stellar/
 * 用于专栏/专题文章，一个专栏类似于 wiki 模块中的一个项目文档
 * 区别是：
 * 1. 按发布日期排序，无需手动排序
 * 
 */

'use strict';

class RelatedPage {
  constructor(page) {
    this.id = page._id
    this.wiki = page.wiki
    this.topic = page.topic
    this.title = page.title
    this.path = page.path
    this.path_key = page.path.replace('.html', '')
    this.layout = page.layout
    this.date = page.date
    this.updated = page.updated
  }
}

function getTopicTree(ctx) {
  const tree = {};
  const data = ctx.locals.get('data')
  const list = [];
  for (let key of Object.keys(data)) {
    if (key.endsWith('.DS_Store')) {
      continue
    }
    if (key.startsWith('topic/') && key.length > 5) {
      let newKey = key.replace('topic/', '')
      let obj = data[key]
      obj.id = newKey
      if (!obj.order_by) {
        obj.order_by = '-date'
      }
      if (!obj.path) {
        obj.path = `/topic/${newKey}/`
      }
      if (!obj.tree) {
        obj.tree = []
      }
      obj.pages = []
      list.push(obj)
    }
  }
  for (let item of list) {
    tree[item.id] = item
  }
  return tree
}

function buildPopularPostCache(postEntry, sourcePage) {
  return postEntry.popularPost_tmp_gaData || {
    updated: sourcePage.updated ? String(sourcePage.updated._i || sourcePage.updated) : '',
    title: postEntry.title,
    path: sourcePage.path,
    eyeCatchImage: sourcePage.cover || '',
    excerpt: sourcePage.excerpt || sourcePage.description || '',
    date: sourcePage.date || '',
    pv: 0,
    totalPV: 0,
    categories: '',
    tags: [],
    internalLinks: [],
    keywords: [],
    keywordsLength: 0
  }
}

function normalizePostTags(tags) {
  if (!tags) {
    return tags
  }
  return tags.map(tag => {
    if (typeof tag === 'string') {
      return { name: tag }
    }
    return tag
  })
}

function injectTopicPosts(posts, sourcePages, topic, topicList) {
  const existingPostPaths = new Set(posts.data.map(post => post.link || post.path))
  for (const topicName of topicList) {
    const topicObject = topic.tree[topicName]
    if (!topicObject) {
      continue
    }
    for (const relatedPage of topicObject.pages) {
      const sourcePage = sourcePages.find(page => page._id === relatedPage.id || page.path === relatedPage.path)
      if (!sourcePage || existingPostPaths.has(sourcePage.path)) {
        continue
      }
      const postEntry = Object.assign({}, sourcePage, {
        title: `${topicObject.title}-${sourcePage.title}`,
        link: sourcePage.path,
        tags: normalizePostTags(sourcePage.tags)
      })
      // hexo-related-popular-posts 会缓存 posts.data，并假定每个条目都有该字段
      postEntry.popularPost_tmp_gaData = buildPopularPostCache(postEntry, sourcePage)
      posts.data.push(postEntry)
      existingPostPaths.add(sourcePage.path)
    }
  }
  posts.data.sort((a, b) => {
    const stickyDiff = (b.sticky || 0) - (a.sticky || 0)
    if (stickyDiff !== 0) {
      return stickyDiff
    }
    return (b.date || 0) - (a.date || 0)
  })
}

function wrapIndexGenerator(ctx) {
  if (ctx.__stellarTopicIndexWrapped) {
    return
  }
  const indexGenerator = ctx.extend.generator.get('index')
  if (!indexGenerator) {
    return
  }
  ctx.extend.generator.register('index', function(locals) {
    const topic = this.theme.config.topic
    if (topic && topic.tree) {
      const indexLocals = Object.assign({}, locals, {
        posts: Reflect.construct(locals.posts.constructor, [locals.posts.data.slice()])
      })
      const sourcePages = locals.pages.filter(p => p.topic).toArray()
      const topicList = Object.keys(topic.tree).filter(id => sourcePages.some(p => p.topic === id))
      injectTopicPosts(indexLocals.posts, sourcePages, topic, topicList)
      return indexGenerator.call(this, indexLocals)
    }
    return indexGenerator.call(this, locals)
  })
  ctx.__stellarTopicIndexWrapped = true
}

module.exports = ctx => {
  const topic = ctx.locals.get('data').topic || {};
  // 专栏结构树
  topic.tree = getTopicTree(ctx)
  // 索引页显示的专栏列表
  if (topic.publish_list == null) {
    topic.publish_list = ctx.locals.get('data').topics || []
  }

  // 配置 topic 页面
  const sourcePages = ctx.locals.get('pages').filter(p => p.topic).toArray()
  const pages = sourcePages.map(p => new RelatedPage(p))
  const topicList = Object.keys(topic.tree).filter(id => pages.some(p => p.topic === id))

  // 将 page 添加到 topic.tree
  for (const topicName of topicList) {
    const topicObject = topic.tree[topicName]
    if (topicObject) {
      const topicPages = pages.filter(p => p.topic === topicName && topicObject.tree.some(id => "/" + p.path_key === topicObject.path + id))
      topicPages.forEach((page, index) => page.page_number = index + 1)
      topicObject.pages = topicPages
    }
  }

  // topic homepage
  for (let tid of topicList) {
    let topicObject = topic.tree[tid]
    if (topicObject.order_by === '-date') {
      topicObject.pages = topicObject.pages.reverse()
    }
    topicObject.homepage = topicObject.pages[0]
  }

  ctx.theme.config.topic = topic
  wrapIndexGenerator(ctx)
}
