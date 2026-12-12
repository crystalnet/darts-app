/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Read stylesheets from disk: vitest returns empty text for CSS imports (even ?raw).
const ROOT = join(__dirname, '../../../src/ui')
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : []
  })
// tokens.css defines the values and base.css owns the reduced-motion overrides: both are exempt.
const EXEMPT = new Set(['ds/tokens.css', 'ds/base.css'])
const files = Object.fromEntries(
  cssFiles(ROOT)
    .map((p) => [relative(ROOT, p).replaceAll('\\', '/'), readFileSync(p, 'utf8')] as const)
    .filter(([p]) => !EXEMPT.has(p)),
)

// Every declaration whose property matches `prop`, as "file: property: value" (comments stripped).
const declarations = (prop: RegExp) =>
  Object.entries(files).flatMap(([path, src]) =>
    [...src.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[{;\s])([a-z-]+)\s*:\s*([^;{}]+)/g)]
      .filter((m) => prop.test(m[1]))
      .map((m) => ({ path, prop: m[1], value: m[2].trim() })),
  )
const offenders = (prop: RegExp, ok: (value: string) => boolean) =>
  declarations(prop)
    .filter((d) => !ok(d.value))
    .map((d) => `${d.path}: ${d.prop}: ${d.value}`)

describe('type, motion and colour tokens', () => {
  it('font-weight only via --fw-*', () => {
    expect(offenders(/^font-weight$/, (v) => /^var\(--fw-[\w-]+\)$/.test(v))).toEqual([])
  })

  it('font-size only via --fs-*', () => {
    expect(offenders(/^font-size$/, (v) => v === 'inherit' || /var\(--fs-[\w-]+\)/.test(v))).toEqual([])
  })

  it('durations only via --dur-*', () => {
    // Strip var(...) first so a token name can never look like a raw time.
    const raw = (v: string) => !/\d+(\.\d+)?m?s\b/.test(v.replace(/var\([^)]*\)/g, ''))
    expect(offenders(/^(transition|animation|[a-z-]*-duration|[a-z-]*-delay)$/, raw)).toEqual([])
  })

  it('no colour keywords', () => {
    const colourProp = /^(color|background[\w-]*|border[\w-]*|fill|stroke|outline[\w-]*|box-shadow)$/
    const allowed = new Set(['transparent', 'currentcolor', 'inherit', 'none'])
    const keyword = (v: string) =>
      v
        .replace(/var\([^)]*\)|url\([^)]*\)/g, '')
        .toLowerCase()
        .split(/[^a-z-]+/)
        .filter((w) => w && !allowed.has(w) && CSS_COLOURS.has(w))
    expect(offenders(colourProp, (v) => keyword(v).length === 0)).toEqual([])
  })
})

const CSS_COLOURS = new Set(
  ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
    'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
    'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
    'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
    'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
    'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
    'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
    'whitesmoke yellow yellowgreen').split(' '),
)
