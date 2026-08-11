/**
 * topic.js v1 | https://github.com/xaoxuu/hexo-theme-stellar/
 * 用于专栏/专题文章，一个专栏类似于 wiki 模块中的一个项目文档
 * 区别是：
 * 1. 按发布日期排序，无需手动排序
 *
 */

'use strict';

const pagination = require('hexo-pagination')
const { slugize } = require('hexo-util')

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
      if (obj.sort == null) {
        obj.sort = 0
      }
      obj.pages = []
      list.push(obj)
    }
  }
  list.sort((p1, p2) => p2.sort - p1.sort)
  for (let item of list) {
    tree[item.id] = item
  }
  return tree
}

function getPublishedProjectIds(tree) {
  return Object.values(tree)
    .filter(item => item.published === true)
    .sort((p1, p2) => (p2.sort || 0) - (p1.sort || 0))
    .map(item => item.id)
}

function makeCollection(reference, items) {
  return Reflect.construct(reference.constructor, [items])
}

function getArray(collection) {
  if (!collection) {
    return []
  }
  if (Array.isArray(collection)) {
    return collection
  }
  if (typeof collection.toArray === 'function') {
    return collection.toArray()
  }
  if (collection.data) {
    return collection.data.slice()
  }
  return Array.from(collection)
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

function getTimeValue(value) {
  if (!value) {
    return 0
  }
  if (typeof value.valueOf === 'function') {
    return value.valueOf()
  }
  return Number(value) || 0
}

function sortPosts(posts) {
  posts.sort((a, b) => {
    const stickyDiff = (b.sticky || 0) - (a.sticky || 0)
    if (stickyDiff !== 0) {
      return stickyDiff
    }
    return getTimeValue(b.date) - getTimeValue(a.date)
  })
}

function getCategoryPath(config, slugs) {
  let base = config.category_dir || 'categories'
  if (base === '/') {
    base = ''
  }
  if (base && !base.endsWith('/')) {
    base += '/'
  }
  return `${base}${slugs.join('/')}/`
}

function expandCategoryHierarchies(categories, config) {
  if (!categories) {
    return []
  }
  let categoryList = Array.isArray(categories) ? categories : [categories]
  categoryList = categoryList.filter(cat => Array.isArray(cat) || (cat != null && cat !== ''))
  const hasHierarchy = categoryList.some(Array.isArray)
  const hierarchies = hasHierarchy ? categoryList : [categoryList]
  const result = []
  const seen = new Set()

  for (const hierarchy of hierarchies) {
    const parts = (Array.isArray(hierarchy) ? hierarchy : [hierarchy])
      .filter(cat => cat != null && cat !== '')
      .map(cat => typeof cat === 'string' ? cat : cat.name)
      .filter(Boolean)
    const slugs = []
    for (const name of parts) {
      const mappedName = (config.category_map || {})[name] || name
      slugs.push(slugize(mappedName, { transform: config.filename_case }))
      const path = getCategoryPath(config, slugs)
      if (seen.has(path)) {
        continue
      }
      seen.add(path)
      result.push({
        name,
        slug: slugs[slugs.length - 1],
        path
      })
    }
  }

  return result
}

function normalizePostCategories(categories, config) {
  if (!categories) {
    return categories
  }
  return expandCategoryHierarchies(categories, config).map(cat => ({
    name: cat.name,
    path: cat.path,
    slug: cat.slug
  }))
}

function getTagPath(config, tagName) {
  let base = config.tag_dir || 'tags'
  if (!base.endsWith('/')) {
    base += '/'
  }
  const map = config.tag_map || {}
  const mappedName = Object.prototype.hasOwnProperty.call(map, tagName) ? (map[tagName] || tagName) : tagName
  return `${base}${slugize(mappedName, { transform: config.filename_case })}/`
}

function normalizePostTags(tags, config) {
  if (!tags) {
    return tags
  }
  return tags.map(tag => {
    if (typeof tag === 'string') {
      return {
        name: tag,
        path: getTagPath(config, tag)
      }
    }
    if (tag.path) {
      return tag
    }
    return Object.assign({}, tag, {
      path: getTagPath(config, tag.name)
    })
  })
}

function createTopicPost(sourcePage, topicObject, config) {
  const postEntry = Object.assign({}, sourcePage, {
    title: `${topicObject.title}-${sourcePage.title}`,
    link: sourcePage.path,
    layout: 'post',
    categories: normalizePostCategories(sourcePage.categories, config),
    tags: normalizePostTags(sourcePage.tags, config)
  })
  // hexo-related-popular-posts 会缓存 posts.data，并假定每个条目都有该字段。
  postEntry.popularPost_tmp_gaData = buildPopularPostCache(postEntry, sourcePage)
  return postEntry
}

function buildTopicPosts(sourcePages, topic, topicList, config) {
  const posts = []
  const existingPostPaths = new Set()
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
      posts.push(createTopicPost(sourcePage, topicObject, config))
      existingPostPaths.add(sourcePage.path)
    }
  }
  sortPosts(posts)
  return posts
}

function injectTopicPosts(posts, topicPosts) {
  const existingPostPaths = new Set(posts.data.map(post => post.link || post.path))
  for (const postEntry of topicPosts) {
    const path = postEntry.link || postEntry.path
    if (existingPostPaths.has(path)) {
      continue
    }
    posts.data.push(postEntry)
    existingPostPaths.add(path)
  }
  sortPosts(posts.data)
}

function indexRenderedTopicPages(locals) {
  const pageMap = new Map()
  const pages = locals.pages ? getArray(locals.pages) : []
  for (const page of pages) {
    if (!page || !page.topic) {
      continue
    }
    for (const key of [page._id, page.path, page.link]) {
      if (key) {
        pageMap.set(key, page)
      }
    }
  }
  return pageMap
}

function getDefinedValue(primary, fallback) {
  return primary == null ? fallback : primary
}

function hydrateTopicPost(post, renderedPage) {
  if (!renderedPage) {
    return post
  }

  const hydrated = Object.assign({}, post, {
    content: getDefinedValue(renderedPage.content, post.content),
    excerpt: getDefinedValue(renderedPage.excerpt, post.excerpt),
    description: getDefinedValue(renderedPage.description, post.description),
    more: getDefinedValue(renderedPage.more, post.more),
    _content: getDefinedValue(renderedPage._content, post._content)
  })

  if (hydrated.popularPost_tmp_gaData) {
    hydrated.popularPost_tmp_gaData = Object.assign({}, hydrated.popularPost_tmp_gaData, {
      excerpt: hydrated.excerpt || hydrated.description || hydrated.popularPost_tmp_gaData.excerpt || ''
    })
  }
  return hydrated
}

function hydrateTopicPosts(topicPosts, locals) {
  const pageMap = indexRenderedTopicPages(locals)
  return topicPosts.map(post => {
    const renderedPage = pageMap.get(post._id) || pageMap.get(post.path) || pageMap.get(post.link)
    return hydrateTopicPost(post, renderedPage)
  })
}

function cloneTaxonomyItem(item, posts) {
  return Object.assign({}, item, {
    posts,
    length: posts.length
  })
}

function getStableCategoryId(category) {
  return category._id || category.path
}

function normalizeCategoryPath(path) {
  if (!path) {
    return ''
  }
  return path.endsWith('/') ? path : `${path}/`
}

function getParentCategoryPath(path) {
  const normalizedPath = normalizeCategoryPath(path)
  const parts = normalizedPath.split('/').filter(Boolean)
  if (parts.length <= 1) {
    return ''
  }
  return `${parts.slice(0, -1).join('/')}/`
}

function hydrateCategoryHierarchy(categories) {
  const categoryByPath = new Map()
  const hydrated = categories.map(category => {
    const nextCategory = Object.assign({}, category)
    nextCategory._id = getStableCategoryId(nextCategory)
    categoryByPath.set(normalizeCategoryPath(nextCategory.path), nextCategory)
    return nextCategory
  })

  for (const category of hydrated) {
    if (category.parent) {
      continue
    }
    const parentPath = getParentCategoryPath(category.path)
    const parentCategory = categoryByPath.get(parentPath)
    if (parentCategory) {
      category.parent = parentCategory._id
    }
  }
  return hydrated
}

function buildMergedCategories(ctx, locals, topicPosts) {
  const groups = new Map()
  locals.categories.each(category => {
    groups.set(category.path, cloneTaxonomyItem(category, category.posts))
  })

  for (const post of topicPosts) {
    for (const category of post.categories || []) {
      const current = groups.get(category.path)
      const posts = current ? getArray(current.posts) : []
      posts.push(post)
      groups.set(category.path, Object.assign({}, current || category, {
        name: category.name,
        path: category.path,
        slug: category.slug,
        posts: makeCollection(locals.posts, posts),
        length: posts.length
      }))
    }
  }

  return makeCollection(locals.categories, hydrateCategoryHierarchy(Array.from(groups.values())))
}

function buildMergedTags(ctx, locals, topicPosts) {
  const groups = new Map()
  locals.tags.each(tag => {
    groups.set(tag.path, cloneTaxonomyItem(tag, tag.posts))
  })

  for (const post of topicPosts) {
    for (const tag of post.tags || []) {
      const current = groups.get(tag.path)
      const posts = current ? getArray(current.posts) : []
      posts.push(post)
      groups.set(tag.path, Object.assign({}, current || tag, {
        name: tag.name,
        path: tag.path,
        posts: makeCollection(locals.posts, posts),
        length: posts.length
      }))
    }
  }

  return makeCollection(locals.tags, Array.from(groups.values()))
}

function getMergedLocals(ctx, locals) {
  const topic = ctx.theme.config.topic
  const topicPosts = hydrateTopicPosts(topic?.virtual_posts || [], locals)
  if (topic) {
    topic.virtual_posts = topicPosts
  }
  const mergedLocals = Object.assign({}, locals, {
    posts: makeCollection(locals.posts, locals.posts.data.slice())
  })
  injectTopicPosts(mergedLocals.posts, topicPosts)
  mergedLocals.categories = buildMergedCategories(ctx, locals, topicPosts)
  mergedLocals.tags = buildMergedTags(ctx, locals, topicPosts)
  return mergedLocals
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
      return indexGenerator.call(this, getMergedLocals(this, locals))
    }
    return indexGenerator.call(this, locals)
  })
  ctx.__stellarTopicIndexWrapped = true
}

function wrapCategoryGenerator(ctx) {
  if (ctx.__stellarTopicCategoryWrapped) {
    return
  }
  const categoryGenerator = ctx.extend.generator.get('category')
  if (!categoryGenerator) {
    return
  }
  ctx.extend.generator.register('category', function(locals) {
    const mergedLocals = getMergedLocals(this, locals)
    const config = this.config
    const perPage = config.category_generator.per_page
    const paginationDir = config.pagination_dir || 'page'
    const orderBy = config.category_generator.order_by || '-date'
    return mergedLocals.categories.reduce((result, category) => {
      if (!category.length) {
        return result
      }
      const posts = category.posts.sort(orderBy)
      const data = pagination(category.path, posts, {
        perPage,
        layout: ['category', 'archive', 'index'],
        format: paginationDir + '/%d/',
        data: {
          category: category.name
        }
      })
      return result.concat(data)
    }, [])
  })
  ctx.__stellarTopicCategoryWrapped = true
}

function wrapTagGenerator(ctx) {
  if (ctx.__stellarTopicTagWrapped) {
    return
  }
  const tagGenerator = ctx.extend.generator.get('tag')
  if (!tagGenerator) {
    return
  }
  ctx.extend.generator.register('tag', function(locals) {
    const mergedLocals = getMergedLocals(this, locals)
    const config = this.config
    const perPage = config.tag_generator.per_page
    const paginationDir = config.pagination_dir || 'page'
    const orderBy = config.tag_generator.order_by || '-date'
    let tagDir
    const pages = mergedLocals.tags.reduce((result, tag) => {
      if (!tag.length) {
        return result
      }
      const posts = tag.posts.sort(orderBy)
      const data = pagination(tag.path, posts, {
        perPage,
        layout: ['tag', 'archive', 'index'],
        format: paginationDir + '/%d/',
        data: {
          tag: tag.name
        }
      })
      return result.concat(data)
    }, [])

    if (config.tag_generator.enable_index_page) {
      tagDir = config.tag_dir
      if (tagDir[tagDir.length - 1] !== '/') {
        tagDir += '/'
      }
      pages.push({
        path: tagDir,
        layout: ['tag-index', 'tag', 'archive', 'index'],
        posts: mergedLocals.posts,
        data: {
          base: tagDir,
          total: 1,
          current: 1,
          current_url: tagDir,
          posts: mergedLocals.posts,
          prev: 0,
          prev_link: '',
          next: 0,
          next_link: '',
          tags: mergedLocals.tags
        }
      })
    }

    return pages
  })
  ctx.__stellarTopicTagWrapped = true
}

module.exports = ctx => {
  const topic = ctx.locals.get('data').topic || {};
  // 专栏结构树
  topic.tree = getTopicTree(ctx)
  // 索引页显示的专栏列表
  topic.publish_list = getPublishedProjectIds(topic.tree)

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

  topic.virtual_posts = buildTopicPosts(sourcePages, topic, topicList, ctx.config)
  topic.getMergedLocals = getMergedLocals
  ctx.theme.config.topic = topic
  wrapIndexGenerator(ctx)
  wrapCategoryGenerator(ctx)
  wrapTagGenerator(ctx)
}
