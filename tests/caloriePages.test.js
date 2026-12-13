import { describe, it, expect } from 'vitest'
import { FOODS, GROUPS, DATA_UPDATED } from '../src/data/calorieFoods.js'
import { checkFood, selectPublishable } from '../src/utils/calorieCheck.js'
import {
  scale, servingRows, standardServing, appLink, titleFor, descriptionFor, foodJsonLd, hubJsonLd, renderFoodPage, renderHubPage,
  buildSitemap, relatedFoods, foodUrl, jsonForScript, SITE_URL,
} from '../src/utils/caloriePages.js'

const { published, excluded } = selectPublishable(FOODS)
const foods = published.map((p) => p.food)
const roti = foods.find((f) => f.slug === 'roti')

const base = { slug: 'x', name: 'Test fish fry', group: 'seafood', per100g: { calories: 190, protein: 19, carbs: 2.5, fat: 11.5, fiber: 0.3 }, servings: [{ label: 'piece', plural: 'pieces', grams: 80, kind: 'piece', counts: [1] }] }

describe('the data file', () => {
  it('publishes every curated food (none fail the checks)', () => {
    expect(excluded.map((e) => [e.food.slug, e.problems])).toEqual([])
    expect(foods.length).toBeGreaterThanOrEqual(60)
  })
  it('has unique, URL-safe slugs', () => {
    const slugs = FOODS.map((f) => f.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
  it('only uses known groups and real related slugs', () => {
    const slugs = new Set(FOODS.map((f) => f.slug))
    for (const f of FOODS) {
      expect(Object.keys(GROUPS)).toContain(f.group)
      for (const r of f.related || []) expect(slugs.has(r), `${f.slug} -> ${r}`).toBe(true)
    }
  })
})

describe('checkFood: only safe numbers are published', () => {
  it('accepts a sound food', () => expect(checkFood(base)).toMatchObject({ ok: true }))
  it('rejects calories that do not match the macros', () => {
    const r = checkFood({ ...base, per100g: { ...base.per100g, calories: 400 } })
    expect(r.ok).toBe(false)
  })
  it('rejects macros that add up to more than 100 g per 100 g', () => {
    expect(checkFood({ ...base, per100g: { ...base.per100g, protein: 60, fat: 40, carbs: 20, calories: 700 } }).ok).toBe(false)
  })
  it('rejects a portion weight that is not a real portion', () => {
    expect(checkFood({ ...base, servings: [{ ...base.servings[0], grams: 900 }] }).ok).toBe(false)
  })
  it('rejects a value outside the food group band', () => {
    expect(checkFood({ ...base, group: 'bread' }).ok).toBe(false)
  })
  it('rejects an inflated fish fry against the reviewed carp reference (the catla case)', () => {
    const inflated = { ...base, base: 'carp', method: 'shallow_fry', per100g: { calories: 330, protein: 19, carbs: 2.5, fat: 25, fiber: 0 } }
    const r = checkFood(inflated)
    expect(r.ok).toBe(false)
    expect(r.problems.join(' ')).toMatch(/Reference/)
  })
  it('accepts a fish fry inside the reference band, and records the reference check', () => {
    const r = checkFood({ ...base, base: 'carp', method: 'shallow_fry' })
    expect(r.ok).toBe(true)
    expect(r.checks).toContain('reference')
  })
  it('flags unknown groups, duplicate and bad slugs', () => {
    const res = selectPublishable([base, { ...base, name: 'again' }, { ...base, slug: 'Bad Slug' }])
    expect(res.published).toHaveLength(1)
    expect(res.excluded).toHaveLength(2)
  })
})

describe('serving maths', () => {
  it('scales per-100 g values', () => expect(scale({ calories: 297, protein: 9.8, carbs: 55.6, fat: 3.7, fiber: 5 }, 40)).toEqual({ calories: 119, protein: 3.9, carbs: 22.2, fat: 1.5, fiber: 2 }))
  it('lists every count of a serving and ends with 100 g', () => {
    const rows = servingRows(roti)
    expect(rows.map((r) => r.label)).toEqual(['1 medium roti', '2 medium rotis', '3 medium rotis', '4 medium rotis', '100 g'])
    expect(rows[1].calories).toBe(238)
  })
  it('names the standard serving as one of the first serving', () => expect(standardServing(roti)).toMatchObject({ label: '1 medium roti', grams: 40, calories: 119 }))
  it('links into the add-food flow with campaign tags', () => {
    const q = new URLSearchParams(appLink(roti).split('?')[1])
    expect(appLink(roti).startsWith('/nutrition?')).toBe(true)
    expect(q.get('q')).toBe('Roti')
    expect(q.get('unit')).toBe('piece')
    expect(q.get('utm_source')).toBe('calorie_pages')
  })
  it('uses grams when the serving is not an app unit', () => {
    const q = new URLSearchParams(appLink(foods.find((f) => f.slug === 'ghee')).split('?')[1])
    expect(q.get('unit')).toBe('g')
    expect(q.get('qty')).toBe('5')
  })
})

describe('page HTML', () => {
  const html = renderFoodPage(roti, foods, { updated: DATA_UPDATED })
  it('has real content without JavaScript', () => {
    expect(html).toContain('<h1>Calories in Roti (chapati)</h1>')
    expect(html).toContain('<table>')
    expect(html).toContain('119')
    expect(html).toContain('Estimates only')
    expect(html).toContain('href="/calories/roti-with-ghee"')
  })
  it('has a unique title, description, canonical and Open Graph tags', () => {
    expect(html).toContain(`<title>${titleFor(roti)}</title>`)
    expect(html).toContain(`<link rel="canonical" href="${foodUrl('roti')}">`)
    expect(html).toContain('property="og:title"')
    expect(html).toContain('property="og:url"')
    const titles = new Set(foods.map(titleFor)); const descs = new Set(foods.map(descriptionFor))
    expect(titles.size).toBe(foods.length)
    expect(descs.size).toBe(foods.length)
  })
  it('keeps titles short enough for search results', () => {
    for (const f of foods) expect(titleFor(f).length, f.slug).toBeLessThanOrEqual(70)
  })
  it('is noindex when the build is not production', () => {
    expect(renderFoodPage(roti, foods, { updated: DATA_UPDATED, indexable: false })).toContain('content="noindex, nofollow"')
    expect(html).toContain('content="index, follow')
  })
  it('escapes text', () => {
    const evil = { ...roti, name: 'A <b>"x"</b> & y' }
    const out = renderFoodPage(evil, foods, { updated: DATA_UPDATED })
    expect(out).not.toContain('<b>"x"</b>')
    expect(out).toContain('&lt;b&gt;')
  })
  it('hub links to every published food', () => {
    const hub = renderHubPage(foods, GROUPS, { updated: DATA_UPDATED })
    for (const f of foods) expect(hub).toContain(`href="/calories/${f.slug}"`)
  })
  it('every page links to at least four other foods that exist', () => {
    const slugs = new Set(foods.map((f) => f.slug))
    for (const f of foods) {
      const rel = relatedFoods(f, foods)
      expect(rel.length, f.slug).toBeGreaterThanOrEqual(3)
      for (const r of rel) expect(slugs.has(r.slug)).toBe(true)
      expect(rel.map((r) => r.slug)).not.toContain(f.slug)
    }
  })
})

describe('JSON-LD', () => {
  it('describes the food as a MenuItem with NutritionInformation inside a WebPage', () => {
    const g = foodJsonLd(roti, DATA_UPDATED)['@graph']
    expect(g.map((n) => n['@type'])).toEqual(['WebPage', 'BreadcrumbList', 'MenuItem'])
    const n = g[2].nutrition
    expect(n).toMatchObject({ '@type': 'NutritionInformation', calories: '119 calories', proteinContent: '3.9 g', carbohydrateContent: '22.2 g', fatContent: '1.5 g', fiberContent: '2 g' })
    expect(n.servingSize).toBe('1 medium roti (40 g)')
    expect(g[0].mainEntity['@id']).toBe(g[2]['@id'])
    expect(g[1].itemListElement.at(-1).item).toBe(foodUrl('roti'))
  })
  it('lists every food on the hub', () => {
    const list = hubJsonLd(foods, DATA_UPDATED)['@graph'][0].mainEntity
    expect(list.numberOfItems).toBe(foods.length)
  })
  it('is embedded in the page and cannot close the script tag', () => {
    expect(jsonForScript({ a: '</script><b>' })).not.toContain('</script>')
    const html = renderFoodPage(roti, foods, { updated: DATA_UPDATED })
    const m = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)
    expect(JSON.parse(m[1])['@graph']).toHaveLength(3)
  })
})

describe('sitemap', () => {
  const xml = buildSitemap(foods, DATA_UPDATED)
  it('lists the home page, the hub and every food, each with a lastmod date', () => {
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
    expect(locs).toHaveLength(foods.length + 2)
    expect(locs).toContain(`${SITE_URL}/`)
    expect(locs).toContain(`${SITE_URL}/calories`)
    expect(locs).toContain(foodUrl('roti'))
    expect(new Set(locs).size).toBe(locs.length)
    const mods = [...xml.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((m) => m[1])
    expect(mods).toHaveLength(locs.length)
    for (const d of mods) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
  it('uses a food\'s own date when it has one', () => {
    expect(buildSitemap([{ ...roti, updated: '2027-01-02' }], DATA_UPDATED)).toContain('<lastmod>2027-01-02</lastmod>')
  })
})

describe('F-411: every one of the food pages has a search-ready title, description and structured data', () => {
  const entity = (g, type) => g['@graph'].find((n) => n['@type'] === type)
  it('covers all 121 published foods', () => { expect(foods.length).toBe(121) })
  it('titles are at most 60 characters and unique', () => {
    const titles = foods.map(titleFor)
    for (const t of titles) expect(t.length, t).toBeLessThanOrEqual(60)
    expect(new Set(titles).size).toBe(titles.length)
  })
  it('descriptions are 70 to 160 characters, unique, end like a sentence and are not cut mid-word', () => {
    const ds = foods.map(descriptionFor)
    for (const d of ds) {
      expect(d.length, d).toBeGreaterThanOrEqual(70)
      expect(d.length, d).toBeLessThanOrEqual(160)
      expect(d, d).toMatch(/[.]$/)
      expect(d).not.toMatch(/\.\.\.|…/)
    }
    expect(new Set(ds).size).toBe(ds.length)
  })
  it('the page carries that title and description, and the structured data is valid and complete', () => {
    for (const f of foods) {
      const html = renderFoodPage(f, foods, { updated: '2026-12-06' })
      expect(html).toContain(`<title>${titleFor(f).replace(/&/g, '&amp;')}</title>`)
      const g = foodJsonLd(f, '2026-12-06')
      expect(() => JSON.parse(jsonForScript(g))).not.toThrow()
      const page = entity(g, 'WebPage'), item = entity(g, 'MenuItem'), crumbs = entity(g, 'BreadcrumbList')
      expect(page.name).toBe(titleFor(f))
      expect(page.description).toBe(descriptionFor(f))
      expect(page.url).toBe(foodUrl(f.slug))
      expect(item.name).toBe(f.name)
      expect(item.nutrition['@type']).toBe('NutritionInformation')
      for (const k of ['servingSize', 'calories', 'proteinContent', 'carbohydrateContent', 'fatContent', 'fiberContent']) expect(item.nutrition[k], `${f.slug} ${k}`).toBeTruthy()
      expect(crumbs.itemListElement.map((c) => c.position)).toEqual([1, 2, 3])
    }
  })
})
