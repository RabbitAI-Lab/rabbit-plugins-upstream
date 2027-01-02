#!/usr/bin/env node
// okstays: hotels ranked by comfort, from the command line. A thin client for the public OKstays MCP server
// (https://okstays.com/api/mcp): no account, no key, no dependencies. Output is Markdown an AI agent (or a person) can
// read; --json prints the server's answer as it came. Every place comes with its okstays.com link: pass it on as is.

const VERSION = '1.1.0'
// OKSTAYS_MCP_URL points the CLI at another server speaking the same protocol (test/offline.mjs runs a stand-in)
const ENDPOINT = process.env.OKSTAYS_MCP_URL || 'https://okstays.com/api/mcp'
const TIMEOUT_MS = 90_000 // the server wakes from idle on the first call; a new destination can take 20 s
const UA = `okstays-cli/${VERSION} (+https://github.com/okstays/okstays-skill)`
// links the CLI writes itself (only where the server gives an id without a page), tagged as the CLI's own (fromCli)
const LINK_TAG = 'utm_source=okstays-cli&utm_medium=referral&via=mcp'
// Links from the CLI say so (utm_source=okstays-cli), so its visits show apart from the MCP server's in analytics; via=mcp
// stays, so bookings still count in the AI agents' channel (okstays.com lib/tracking.ts reads via=mcp first)
const fromCli = (s) => String(s).replace(/utm_source=okstays-mcp/g, 'utm_source=okstays-cli')

class CliError extends Error {
  constructor(message, code = 1) {
    super(message)
    this.code = code
  }
}

const HELP = `okstays ${VERSION}: hotels ranked by comfort, from what guests report (okstays.com)

Usage: okstays <command> [arguments] [options]

Commands:
  search <destination>      Places ranked by Comfort Score (10 at most per page)
  hotel <id>                One place in depth: scores, why, complaints, link
  compare <id> <id> [...]   Two to four places side by side, with a verdict
  similar <id>              Places in the same destination that score most like it
  city <destination>        A destination at a glance: areas, best months, city tax
  cities [--country <c>]    The destinations covered
  filters                   Every comfort filter (for --need) and travel style (for --style)
  plan "<stops>"            Hotels for a multi-stop trip, e.g. "Lisbon 3, Porto 2"

Before booking, and during the stay:
  sleep <id>                Sleep forecast: month by month and festival nights; with dates, each night
  check <id>                One checklist before booking (needs --checkin and --checkout)
  listing "<link>"          Which OKstays place a Booking.com, Agoda, Trip.com, Expedia or
                            Hotels.com link is, with its summary (quote the link)
  room <id>                 The message to send the place after booking, in its language and English
  fix <problem>             What to do when something goes wrong during the stay (needs --country).
                            Problems: noise, not-as-booked, broken, not-clean, bugs, no-room

Options for search:
  --need <filter>           A quality every place must score 8+ on; repeat it or use commas
                            (quiet, soundproofing, comfy-beds, good-ac, shower, clean, wifi...)
  --style <style>           A travel style: deep-sleep, digital-nomad, family, romantic, business,
                            solo-safe, luxury, budget-comfort, avoid-crowds, long-stays
  --kind <kind>             hotels (default), apartments, guest-houses, hostels or any
  --max-price <usd>         Maximum indicative price a night, in US dollars
  --min-score <0-10>        Minimum Comfort Score
  --area <name>             A neighbourhood or area
  --near <lat,lng>          Near a landmark the user names; --radius <km> (default 3)
  --sort <order>            best (default), cheapest, priciest, value or nearest
  --name <text>             Look a place up by name in this destination
  --limit <1-10>            Places per page (default 10); --page <1-5> for the next ones

Stay (search, hotel, compare, similar, city, sleep, check, listing): --checkin YYYY-MM-DD
  --checkout YYYY-MM-DD --adults <1-8>. Links then open each place's page on those dates.

Options for hotel: --full (every signal), --focus <filter,...> (the qualities the user asked about)
Options for similar: --cheaper, --max-price <usd>, --limit <1-10>
Options for plan: --start YYYY-MM-DD, --style, --kind, --need, --max-price, --min-score, --adults,
  --alternatives <0-3>. Stops: "City nights, City nights"; an area in brackets: "Lisbon (Alfama) 3".
  With --start, each pick says how it sleeps on the stop's nights.
Options for room: --lang <code> (the language of the message, e.g. it; English comes too)
Options for fix: --country <country> (where the stay is, e.g. Spain), --lang en|es|fr|it|pt

Output: Markdown. --json prints the server's answer as JSON. --help, --version.

Examples:
  okstays search barcelona --need quiet --need comfy-beds --max-price 200
  okstays search tokyo --style deep-sleep --kind any --limit 5
  okstays hotel 9650857
  okstays compare 9650857 1242978
  okstays plan "Lisbon 3, Porto 2" --style deep-sleep --start 2027-05-10
  okstays check 5799748 --checkin 2027-04-16 --checkout 2027-04-20
  okstays fix noise --country Spain --lang es

Fair use: 60 calls a minute and 2,000 a day per user. Rankings are never paid for.
More: https://okstays.com/mcp`

// ── arguments ───────────────────────────────────────────────────────────────────────────────────────────────────
const BOOLEAN = new Set(['json', 'full', 'cheaper', 'help', 'version'])
const REPEATABLE = new Set(['need', 'focus'])
const KNOWN = new Set([...BOOLEAN, ...REPEATABLE, 'style', 'kind', 'max-price', 'min-score', 'area', 'near', 'radius', 'sort',
  'name', 'limit', 'page', 'checkin', 'checkout', 'adults', 'country', 'start', 'alternatives', 'lang', 'language'])

function parseArgs(argv) {
  const positional = []
  const opts = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '-h') { opts.help = true; continue }
    if (a === '-v') { opts.version = true; continue }
    if (!a.startsWith('--')) { positional.push(a); continue }
    let [key, value] = a.slice(2).split(/=(.*)/s)
    if (!KNOWN.has(key)) throw new CliError(`Unknown option --${key}. See okstays --help.`)
    if (BOOLEAN.has(key)) { opts[key] = true; continue }
    if (value === undefined) {
      value = argv[++i]
      if (value === undefined || value.startsWith('--')) throw new CliError(`--${key} needs a value. See okstays --help.`)
    }
    if (REPEATABLE.has(key)) {
      const parts = value.split(',').map((s) => s.trim()).filter(Boolean)
      opts[key] = [...(opts[key] || []), ...parts]
    } else opts[key] = value
  }
  return { positional, opts }
}

function num(opts, key, { min, max, int = false } = {}) {
  if (opts[key] === undefined) return undefined
  const n = Number(opts[key])
  if (!Number.isFinite(n) || (int && !Number.isInteger(n)) || (min !== undefined && n < min) || (max !== undefined && n > max)) {
    const range = min !== undefined && max !== undefined ? ` from ${min} to ${max}` : min !== undefined ? ` of at least ${min}` : ''
    throw new CliError(`--${key} must be a ${int ? 'whole number' : 'number'}${range}.`)
  }
  return n
}

function date(opts, key) {
  const v = opts[key]
  if (v === undefined) return undefined
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new CliError(`--${key} must be a date as YYYY-MM-DD.`)
  return v
}

/** "comfy-beds" and "comfy beds" both work: the server matches filter ids, names and labels */
const needs = (list) => (list || []).map((s) => (s.includes('_') ? s : s.replace(/-/g, ' ')))

function stay(opts) {
  const out = {}
  const checkin = date(opts, 'checkin')
  const checkout = date(opts, 'checkout')
  if ((checkin && !checkout) || (!checkin && checkout)) throw new CliError('Give both --checkin and --checkout, or neither.')
  if (checkin) Object.assign(out, { checkin, checkout })
  const adults = num(opts, 'adults', { min: 1, max: 8, int: true })
  if (adults !== undefined) out.adults = adults
  return out
}

const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)))

function hotelId(v, what = 'a place id', cmd = 'hotel') {
  if (!v || !/^\d{1,12}$/.test(v)) throw new CliError(`Give ${what}: the number from a search, e.g. okstays ${cmd} 9650857.`)
  return v
}

/** "Lisbon 3, Porto 2", "Lisbon:3; Porto:2", "Lisbon (Alfama) 3 nights" */
function parseStops(text) {
  const stops = String(text || '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean).map((part) => {
    const m = part.match(/^(.+?)\s*(?:\(([^)]+)\))?\s*[:\s]\s*(\d{1,2})\s*(?:nights?)?$/i)
    if (!m) throw new CliError(`Can't read the stop "${part}". Write stops as "City nights", e.g. "Lisbon 3, Porto 2".`)
    const nights = Number(m[3])
    if (nights < 1 || nights > 30) throw new CliError(`"${part}": nights must be from 1 to 30.`)
    return defined({ location: m[1].trim(), nights, district: m[2]?.trim() })
  })
  if (stops.length === 0) throw new CliError('Give the stops, e.g. okstays plan "Lisbon 3, Porto 2".')
  if (stops.length > 8) throw new CliError('A trip can have 8 stops at most.')
  return stops
}

/** A booking site's link as the user pasted it ("www.booking.com/hotel/..." gets its https://); the server says which sites
 *  it reads, so any web address goes */
function listingUrl(v) {
  const s = String(v || '').trim()
  if (!s) throw new CliError('Give the link in quotes, e.g. okstays listing "https://www.booking.com/hotel/pt/example.html".')
  let u
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    throw new CliError(`"${s}" isn't a web address. Give the link in quotes, as the booking site shows it.`)
  }
  if (!u.hostname.includes('.')) throw new CliError(`"${s}" isn't a web address. Give the link in quotes, as the booking site shows it.`)
  if (u.href.length > 2000) throw new CliError('That link is too long. Copy it again from the booking site\'s address bar.')
  return u.href
}

const PROBLEMS = ['noise', 'not-as-booked', 'broken', 'not-clean', 'bugs', 'no-room']

/** "not as booked", "Not_As_Booked" and "not-as-booked" are the same problem */
function problemId(v) {
  const p = String(v || '').trim().toLowerCase().replace(/[\s_]+/g, '-')
  if (!PROBLEMS.includes(p)) {
    throw new CliError(`${p ? `"${v}" isn't one of the problems. ` : ''}Give one of: ${PROBLEMS.join(', ')}, e.g. okstays fix noise --country Spain.`)
  }
  return p
}

/** --lang it, --lang pt-BR (--language works too); the server says which languages it writes */
function lang(opts) {
  const v = opts.lang ?? opts.language
  if (v === undefined) return undefined
  if (!/^[a-z]{2}(-[a-z]{2})?$/i.test(v)) throw new CliError('--lang must be a language code such as en, es, fr, it or pt.')
  return v.length === 2 ? v.toLowerCase() : `${v.slice(0, 2).toLowerCase()}-${v.slice(3).toUpperCase()}`
}

// ── the server ──────────────────────────────────────────────────────────────────────────────────────────────────
async function callTool(name, args) {
  let res
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'User-Agent': UA },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    const why = e?.name === 'TimeoutError' ? `no answer within ${TIMEOUT_MS / 1000} s` : e?.cause?.code || e?.message || 'network error'
    throw new CliError(`Couldn't reach OKstays (${why}). Check the connection and try again.`, 4)
  }
  if (res.status === 429) {
    throw new CliError(`OKstays is limiting requests from this connection. Wait ${res.headers.get('retry-after') || 60} seconds and try again (fair use: 60 calls a minute, 2,000 a day).`, 3)
  }
  const type = res.headers.get('content-type') || ''
  const body = await res.text()
  let data
  try {
    // the server answers with JSON; a streamable-HTTP server may answer with an event stream instead
    data = type.includes('text/event-stream')
      ? JSON.parse(body.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter(Boolean).pop())
      : JSON.parse(body)
  } catch {
    throw new CliError(`OKstays answered HTTP ${res.status} with something unexpected. Try again in a minute.`, 4)
  }
  if (data.error) {
    const said = String(data.error.message || 'request failed')
    // a command newer than the server it reached (listing, room and fix came with OKstays MCP 4.7): say so plainly
    if (/^unknown tool\b/i.test(said)) {
      throw new CliError(`the OKstays server doesn't offer "okstays ${COMMAND_OF[name] || name}" yet (it answered: ${said}). Try again after its next update.`, 2)
    }
    throw new CliError(`OKstays: ${said}`, res.status >= 500 ? 4 : 2)
  }
  const result = data.result || {}
  const text = (result.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n')
  if (result.isError) throw new CliError(cliWords(text) || 'OKstays could not answer this request.', /limit|busy|retry/i.test(text) ? 3 : 2)
  try {
    return JSON.parse(text)
  } catch {
    return { text }
  }
}

/** Each server tool's command here */
const COMMAND_OF = {
  search_hotels: 'search', get_hotel: 'hotel', compare_hotels: 'compare', find_similar_hotels: 'similar', get_city_overview: 'city',
  list_cities: 'cities', get_filters: 'filters', plan_trip: 'plan', sleep_forecast: 'sleep', check_before_booking: 'check',
  check_listing: 'listing', room_request: 'room', fix_my_stay: 'fix',
}
const TOOL_NAMES = new RegExp(`\\b(${Object.keys(COMMAND_OF).join('|')})\\b`, 'g')

/** The server's errors name its tools; say the CLI's commands instead */
const cliWords = (text) => String(text || '').replace(/Use list_cities/g, 'Run okstays cities').replace(TOOL_NAMES, (t) => `okstays ${COMMAND_OF[t]}`)
  .replace(/\bhotel_name\b/g, '--name')

// ── Markdown ────────────────────────────────────────────────────────────────────────────────────────────────────
const KIND = { hotels: 'hotel', apartments: 'apartment', 'guest-houses': 'guest house', hostels: 'hostel', other: 'place' }
const cs = (n) => (typeof n === 'number' ? n.toFixed(2) : 'n/a')
const sc = (n) => (typeof n === 'number' ? n.toFixed(1) : 'n/a')
const usd = (n) => (typeof n === 'number' ? `US$${Math.round(n).toLocaleString('en-US')}` : null)
const count = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : n)

function slugify(name) {
  // the site's own slug rule (a page with another slug redirects to the right one)
  const fold = { ł: 'l', ı: 'i', đ: 'd', ß: 'ss', ð: 'd', þ: 'th', æ: 'ae', ø: 'o', œ: 'oe', ħ: 'h' }
  return String(name || '').toLowerCase().replace(/[\u0142\u0131\u0111\u00df\u00f0\u00fe\u00e6\u00f8\u0153\u0127]/g, (c) => fold[c]).normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'place'
}
const pageOf = (h) => h.page || `https://okstays.com/hotel/${h.id}/${slugify(h.name)}?${LINK_TAG}`

/** A checked serious guest report (MCP 4.6): what was reported and the note, never the score it sits on (that's Safe area's) */
const reportText = (c) => `Checked serious guest report: ${c.label}${c.why ? `. ${c.why}` : ''}`

/** One place as a block: the facts line, its strengths (+) and complaints (-) with the reasons, then its link */
function placeBlock(h, i, extra = []) {
  const head = [`**${h.name}**${h.kind && KIND[h.kind] ? ` (${KIND[h.kind]})` : ''}`, `Comfort Score ${cs(h.comfort_score)}`]
  if (usd(h.price_usd)) head.push(`${usd(h.price_usd)} a night`)
  if (h.district) head.push(h.district)
  const lines = [`${i === undefined ? '-' : `${i}.`} ${head.join(' · ')}`]
  const facts = [...extra]
  if (typeof h.guest_rating === 'number') facts.push(`guest rating ${sc(h.guest_rating)}${h.reviews ? ` from ${count(h.reviews)} reviews` : ''}`)
  if (typeof h.persona_score === 'number') facts.push(`travel style score ${cs(h.persona_score)}`)
  if (typeof h.distance_km === 'number') facts.push(`${h.distance_km} km away`)
  if (h.area_type) facts.push(h.area_type)
  facts.push(`id ${h.id}`)
  lines.push(`   ${facts.join(' · ')}`)
  for (const s of h.strengths || []) lines.push(`   + ${s.label} ${sc(s.score)}${s.why ? `: ${s.why}` : ''}`)
  for (const c of h.caveats || []) lines.push(`   - ${c.reported ? reportText(c) : `${c.label} ${sc(c.score)}${c.why ? `: ${c.why}` : ''}`}`)
  if (h.city_tax) lines.push(`   ${h.city_tax}`)
  lines.push(`   ${pageOf(h)}`)
  return lines.join('\n')
}

function footer(d, more) {
  const out = []
  if (more) out.push(more)
  if (d.see_also) out.push(`All of them on OKstays: ${d.see_also}`)
  if (d.stay_note) out.push(d.stay_note)
  if (d.note) out.push(d.note)
  return out.length ? `\n${out.join('\n')}` : ''
}

function evidenceLine(list) {
  const ev = [...new Set(list.map((h) => h.evidence).filter(Boolean))]
  return ev.length === 1 ? `\n\n${ev[0]}` : ''
}

/** {"check_in":"2027-04-02","check_out":"2027-04-05","nights":3,"adults":2} -> "2027-04-02 to 2027-04-05 (3 nights), 2 adults" */
function stayText(s) {
  if (typeof s === 'string') return s
  const parts = []
  if (s.check_in && s.check_out) parts.push(`${s.check_in} to ${s.check_out}${s.nights ? ` (${s.nights} night${s.nights === 1 ? '' : 's'})` : ''}`)
  if (s.adults) parts.push(`${s.adults} adult${s.adults === 1 ? '' : 's'}`)
  return parts.join(', ') || JSON.stringify(s)
}

function fmtSearch(d, rerun, perPage = 10) {
  const list = d.hotels || []
  const kind = d.property_type && d.property_type !== 'any' ? d.property_type.replace('-', ' ') : 'places to stay'
  const out = [`# ${kind.charAt(0).toUpperCase() + kind.slice(1)} in ${d.location}`]
  const sub = [`Ranked by ${d.ranked_by || 'OKstays Comfort Score'}`, `${count(d.total_matches ?? list.length)} matches`]
  if (d.pages) sub.push(`page ${d.pages.current} of ${d.pages.total}`)
  out.push(sub.join(' · '))
  if (d.location_note) out.push(d.location_note)
  if (d.stay) out.push(`Stay: ${stayText(d.stay)}`)
  out.push('')
  if (list.length === 0) out.push('No place matches all of this. Try fewer --need filters, a higher --max-price or another --area.')
  list.forEach((h, k) => {
    const extra = []
    if (d.hotel_name && h.in_rankings === false) extra.push(`not ranked: ${h.not_ranked_because || 'outside the rankings'}`)
    out.push(placeBlock(h, ((d.pages?.current || 1) - 1) * perPage + k + 1, extra), '')
  })
  const more = d.next_page ? `More: ${rerun} --page ${d.next_page}` : ''
  return out.join('\n').trimEnd() + evidenceLine(list) + footer(d, more)
}

function fmtHotel(d) {
  const out = [`# ${d.name}`]
  const where = [d.location, d.district, d.address].filter(Boolean).join(' · ')
  if (where) out.push(where)
  const top = [`Comfort Score ${cs(d.comfort_score)}/10`]
  if (d.rank_line) top.push(`${d.rank_line}${d.city_hotels ? ` (of ${count(d.city_hotels)})` : ''}`)
  if (usd(d.price_usd)) top.push(`${usd(d.price_usd)} a night (indicative)`)
  if (typeof d.guest_rating === 'number') top.push(`guest rating ${sc(d.guest_rating)}${d.reviews ? ` from ${count(d.reviews)} reviews` : ''}`)
  out.push(top.join(' · '))
  if (d.comfort_score_note) out.push(d.comfort_score_note)
  if (d.in_rankings === false) out.push(`Not in the rankings${d.not_ranked_because ? `: ${d.not_ranked_because}` : '.'}`)
  if (d.evidence) out.push(d.evidence)
  if (d.description) out.push('', d.description)
  if (d.score_breakdown) {
    const b = d.score_breakdown
    const parts = [['Must-haves', b.must_haves], ['Sleep & room', b.sleep_room], ['Service', b.service], ['Perks', b.extras], ['Location', b.location]]
    out.push('', `Parts: ${parts.filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${sc(v)}`).join(' · ')}`)
  }
  const section = (title, list) => {
    if (!list?.length) return
    out.push('', `## ${title}`)
    for (const s of list) {
      if (s.reported) {
        out.push(`- ${reportText(s)}`)
        continue
      }
      const v = s.not_offered ? 'not offered' : s.score === null || s.score === undefined ? 'no score' : sc(s.score)
      out.push(`- ${s.label} ${v}${s.why ? `: ${s.why}` : ''}`)
    }
  }
  section('Must-haves', d.must_haves)
  section('What the user asked about', d.asked_about || d.focus)
  section('Strengths', d.strengths)
  section('Complaints', d.caveats)
  if (Array.isArray(d.filters)) section('Every signal', d.filters)
  if (d.area && typeof d.area === 'object') {
    const a = d.area
    const bits = [a.type && `area: ${a.type}`, typeof a.sights_within_1km === 'number' && `${a.sights_within_1km} sights within 1 km`,
      typeof a.bars_within_300m === 'number' && `${a.bars_within_300m} bars within 300 m`,
      typeof a.nearest_metro_train_tram_stop_m === 'number' && `public transport ${a.nearest_metro_train_tram_stop_m} m away`].filter(Boolean)
    if (bits.length) out.push('', bits.join(' · '))
  }
  if (d.city_tax) out.push(d.city_tax)
  if (d.full_detail) out.push(`More: okstays hotel ${d.id} --full ${d.full_detail.replace(/^detail="full" /, '')}`)
  out.push('', `OKstays page: ${d.page}`)
  if (d.city_page) out.push(`Its destination: ${d.city_page}`)
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

function fmtCompare(d) {
  const hs = d.hotels || []
  const out = ['# Side by side', '']
  const row = (label, f) => `| ${label} | ${hs.map(f).join(' | ')} |`
  out.push(`| | ${hs.map((h) => h.name.replace(/\|/g, '/')).join(' | ')} |`, `|---|${hs.map(() => '---').join('|')}|`)
  out.push(row('Comfort Score', (h) => cs(h.comfort_score)))
  out.push(row('Price a night', (h) => usd(h.price_usd) || 'n/a'))
  out.push(row('Area', (h) => h.district || ''))
  const parts = [['Must-haves', 'must_haves'], ['Sleep & room', 'sleep_room'], ['Service', 'service'], ['Perks', 'extras'], ['Location', 'location']]
  for (const [label, key] of parts) out.push(row(label, (h) => sc(h.score_breakdown?.[key])))
  out.push(row('Guest rating', (h) => (typeof h.guest_rating === 'number' ? sc(h.guest_rating) : 'n/a')))
  if (d.main_differences?.length) {
    out.push('', '## Where they differ most')
    for (const m of d.main_differences) {
      const vals = (m.scores || []).map((s) => `${s.name}: ${s.not_offered ? 'not offered' : s.score === null ? 'no score' : sc(s.score)}`)
      out.push(`- ${m.label}${m.leader ? ` (better: ${m.leader})` : ''}: ${vals.join('; ')}`)
    }
  }
  const v = d.verdict || {}
  const verdict = [v.best_comfort && `best comfort: ${v.best_comfort.name} (${cs(v.best_comfort.comfort_score)})`,
    v.cheapest && `cheapest: ${v.cheapest.name} (${usd(v.cheapest.price_usd)})`,
    v.best_value && `best value: ${v.best_value.name}${v.best_value.comfort_points_per_100_usd ? ` (${v.best_value.comfort_points_per_100_usd} comfort points per US$100)` : ''}`].filter(Boolean)
  if (verdict.length) out.push('', `Verdict: ${verdict.join('; ')}.`)
  out.push('', '## Each place')
  hs.forEach((h, k) => out.push(placeBlock(h, k + 1), ''))
  return out.join('\n').trimEnd() + footer({ note: d.note, stay_note: d.stay_note })
}

function fmtSimilar(d) {
  const ref = d.similar_to || {}
  const out = [`# Like ${ref.name} (Comfort Score ${cs(ref.comfort_score)}${usd(ref.price_usd) ? `, ${usd(ref.price_usd)}` : ''})`, '']
  ;(d.hotels || []).forEach((h, k) => {
    const extra = []
    if (typeof h.similarity_percent === 'number') extra.push(`${h.similarity_percent}% similar`)
    if (typeof h.price_difference_usd === 'number') extra.push(`${h.price_difference_usd >= 0 ? '+' : '-'}${usd(Math.abs(h.price_difference_usd))} a night`)
    if (h.both_strong_on?.length) extra.push(`both strong on ${h.both_strong_on.map((s) => (typeof s === 'string' ? s : s.label)).join(', ')}`)
    out.push(placeBlock(h, k + 1, extra), '')
  })
  if (!d.hotels?.length) out.push('Nothing close enough in this destination.')
  return out.join('\n').trimEnd() + footer(d)
}

function fmtCity(d) {
  const out = [`# ${d.location}`]
  const top = [`${count(d.scored_hotels)} places scored`, `average Comfort Score ${cs(d.avg_comfort_score)}`]
  if (usd(d.median_price_usd)) top.push(`median ${usd(d.median_price_usd)} a night`)
  out.push(top.join(' · '))
  if (d.location_note) out.push(d.location_note)
  if (d.strongest_on?.length) out.push(`Better than the average place on: ${d.strongest_on.map((s) => s.label || s).join(', ')}`)
  if (d.weakest_on?.length) out.push(`Weaker on: ${d.weakest_on.map((s) => s.label || s).join(', ')}`)
  if (d.top_hotels?.length) {
    out.push('', '## Top places')
    d.top_hotels.forEach((h, k) => out.push(`${k + 1}. **${h.name}** · Comfort Score ${cs(h.comfort_score)}${usd(h.price_usd) ? ` · ${usd(h.price_usd)} a night` : ''} · id ${h.id} · ${pageOf(h)}`))
  }
  const w = d.where_to_stay
  if (w?.picks?.length) {
    out.push('', '## Where to stay')
    for (const p of w.picks) out.push(`- ${p.for}: ${p.area}${p.why ? `. ${p.why}` : ''}`)
    if (w.guide) out.push(`Guide: ${w.guide}`)
  } else if (d.best_districts?.length) {
    out.push('', '## Best areas')
    for (const a of d.best_districts.slice(0, 6)) out.push(`- ${a.district}: ${a.hotels} places, average Comfort Score ${cs(a.avg_comfort_score)}${usd(a.avg_price_usd) ? `, ${usd(a.avg_price_usd)} a night` : ''}`)
  }
  const g = d.when_to_go
  if (g) {
    out.push('', '## When to go')
    for (const k of ['best', 'sleep', 'quiet']) if (g[k] && !(k === 'best' && g.sleep?.includes(g.best))) out.push(`- ${g[k]}`)
  }
  if (d.best_for?.length) {
    out.push('', '## Travel styles')
    for (const b of d.best_for.slice(0, 10)) out.push(`- ${b.name}: ${b.hotels} ${b.hotels === 1 ? 'place' : 'places'} · ${b.page}`)
  }
  if (d.city_tax) out.push('', d.city_tax)
  if (d.page) out.push('', `OKstays page: ${d.page}`)
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

function fmtCities(d) {
  const list = d.locations || d.cities || []
  const out = [`# ${count(d.count ?? list.length)} destinations`, '']
  let country = null
  for (const c of [...list].sort((a, b) => (a.country || '').localeCompare(b.country || '') || (b.hotels || 0) - (a.hotels || 0))) {
    if (c.country !== country) {
      country = c.country
      out.push(`## ${country || 'Other'}`)
    }
    out.push(`- ${c.city} (${c.slug}): ${count(c.hotels)} places`)
  }
  return out.join('\n')
}

function fmtFilters(d) {
  const out = ['# Comfort filters (use the id or the label with --need)', '']
  const must = new Set(d.must_haves || [])
  for (const c of d.categories || []) {
    out.push(`## ${c.name}`)
    for (const f of c.filters) out.push(`- ${f.id}: ${f.label}${must.has(f.id) ? ' (must-have)' : ''}. ${f.description || ''}`.trimEnd())
    out.push('')
  }
  if (d.comfort_score_parts?.length) out.push(`Comfort Score parts: ${d.comfort_score_parts.map((p) => `${p.name} ${Math.round(p.weight * 100)}%`).join(' · ')}`, '')
  const styles = d.personas || d.travel_styles || []
  if (styles.length) {
    out.push('# Travel styles (use the id with --style)')
    for (const p of styles) out.push(`- ${p.id}: ${p.name}${p.description ? `. ${p.description}` : ''}`)
  }
  return out.join('\n').trimEnd()
}

function fmtPlan(d) {
  const out = [`# ${d.trip || 'Trip'}${d.nights ? `: ${d.nights} nights` : ''}`]
  if (d.dates) out.push(typeof d.dates === 'string' ? d.dates : JSON.stringify(d.dates))
  for (const s of d.stops || []) {
    const when = [s.check_in && `${s.check_in} to ${s.check_out}`, `${s.nights} night${s.nights === 1 ? '' : 's'}`].filter(Boolean).join(', ')
    out.push('', `## ${s.stop}. ${s.location} (${when})`)
    if (s.note) out.push(s.note)
    if (s.pick) out.push(placeBlock(s.pick, undefined, ['the pick']))
    else out.push('No place matches this stop. Loosen the filters for it.')
    if (s.pick_sleep) out.push(`Sleep at the pick on these nights${s.pick_sleep.outlook ? ` (${s.pick_sleep.outlook})` : ''}: ${s.pick_sleep.summary || 'no forecast'}`)
    for (const a of s.alternatives || []) out.push(placeBlock(a, undefined, ['alternative']))
    if (s.typical_weather) {
      const t = s.typical_weather
      out.push(`Weather then: ${typeof t === 'string' ? t : [t.high_c !== undefined && `highs ${t.high_c}°C`, t.low_c !== undefined && `lows ${t.low_c}°C`, t.rainy_days !== undefined && `${t.rainy_days} rainy days`].filter(Boolean).join(', ')}`)
    }
    if (s.see_also) out.push(`More for this stop: ${s.see_also}`)
  }
  if (d.uncovered?.length) out.push('', `Not covered by OKstays: ${d.uncovered.join(', ')}.`)
  if (usd(d.estimated_total_usd)) out.push('', `Indicative total for the stays: ${usd(d.estimated_total_usd)}`)
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

// ── before booking and during the stay (MCP 4.6 and 4.7) ───────────────────────────────────────────────────────────
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1)
/** ["a", "b", "c"] -> "a, b and c" (or "a, b or c") */
const and = (xs, word = 'and') => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${word} ${xs[xs.length - 1]}` : xs.join(''))

/** "2027-04-16" -> "Friday 16 April" */
function dayName(iso) {
  const t = new Date(`${iso}T12:00:00Z`)
  return Number.isNaN(t.getTime()) ? String(iso) : `${DAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`
}

/** Months in the year's order as runs: "January to March, May, July and August"; all twelve: "all year" */
function monthRuns(names) {
  const idx = [...new Set(names.map((m) => MONTHS.indexOf(m)))].sort((a, b) => a - b)
  if (idx.includes(-1)) return and(names)
  if (idx.length === 12) return 'all year'
  const parts = []
  for (let i = 0; i < idx.length; i++) {
    let j = i
    while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++
    if (j - i >= 2) parts.push(`${MONTHS[idx[i]]} to ${MONTHS[idx[j]]}`)
    else for (let k = i; k <= j; k++) parts.push(MONTHS[idx[k]])
    i = j
  }
  return and(parts)
}

/** [{date, nights: "fair"}, ...] -> one line per run of nights with the same outlook */
function nightRuns(nights) {
  if (nights.length > 1 && nights.every((n) => n.nights === nights[0].nights)) return [`- All ${nights.length} nights: ${nights[0].nights}`]
  const out = []
  for (let i = 0; i < nights.length; i++) {
    let j = i
    while (j + 1 < nights.length && nights[j + 1].nights === nights[i].nights) j++
    out.push(`- ${dayName(nights[i].date)}${j > i ? ` to ${dayName(nights[j].date)}` : ''}: ${nights[i].nights}`)
    i = j
  }
  return out
}

/** A stay's forecast (sleep_forecast's your_stay, check_before_booking's sleep): the outlook, night by night, why, what to do */
function stayForecast(s, { summary = true } = {}) {
  const out = []
  if (summary && (s.outlook || s.summary)) out.push(`${s.outlook ? `Outlook: ${s.outlook}. ` : ''}${s.summary || ''}`.trim())
  if (s.nights?.length) out.push('Night by night:', ...nightRuns(s.nights))
  if (summary && s.what_shapes_it?.length) out.push('What shapes it:', ...s.what_shapes_it.map((x) => `- ${x}`))
  if (summary && s.what_to_do?.length) out.push('What to do:', ...s.what_to_do.map((x) => `- ${x}`))
  return out
}

const isScalar = (v) => v === null || typeof v !== 'object'
const valueText = (v) => (typeof v === 'boolean' ? (v ? 'yes' : 'no') : typeof v === 'number' ? count(v) : String(v))
const keyWords = (k) => cap(String(k).replace(/_usd$/, ' (US$)').replace(/_/g, ' '))
const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const ITEM_KEYS = new Set(['name', 'label', 'title', 'text', 'why', 'description', 'summary', 'url', 'page', 'source'])

/** A small object on one line: its name or label, its text, its other fields, then its link ("Consumo Responde: https://...") */
function itemLine(o) {
  if (isScalar(o)) return valueText(o)
  if (Array.isArray(o)) return o.map(itemLine).join('; ')
  const head = [o.name ?? o.label ?? o.title, o.text ?? o.why ?? o.description ?? o.summary].filter((x) => !empty(x) && isScalar(x)).map(valueText).join(': ')
  const others = Object.entries(o).filter(([k, v]) => !ITEM_KEYS.has(k) && !empty(v))
    .map(([k, v]) => `${keyWords(k).toLowerCase()}: ${isScalar(v) ? valueText(v) : Array.isArray(v) && v.every(isScalar) ? v.map(valueText).join(', ') : itemLine(v)}`)
  const link = [o.url, o.page, o.source].find((x) => typeof x === 'string')
  return [head, others.join(' · '), link].filter(Boolean).join(' · ')
}

/**
 * Any fields this CLI doesn't know yet, as Markdown: short values on one line each, lists as bullets under a heading. So a
 * newer server's answer still shows in full (--json gives it as it came).
 */
function otherFields(d, known) {
  const lines = []
  const blocks = []
  for (const [k, v] of Object.entries(d || {})) {
    if (known.has(k) || k.startsWith('_') || empty(v)) continue
    if (isScalar(v)) lines.push(`${keyWords(k)}: ${valueText(v)}`)
    else if (Array.isArray(v)) blocks.push('', `## ${keyWords(k)}`, ...v.map((x) => `- ${itemLine(x)}`))
    else {
      blocks.push('', `## ${keyWords(k)}`)
      for (const [k2, v2] of Object.entries(v)) {
        if (empty(v2)) continue
        if (Array.isArray(v2) && v2.length > 1) blocks.push(`${keyWords(k2)}:`, ...v2.map((x) => `- ${itemLine(x)}`))
        else blocks.push(`${keyWords(k2)}: ${itemLine(Array.isArray(v2) ? v2[0] : v2)}`)
      }
    }
  }
  return lines.length ? ['', ...lines, ...blocks] : blocks
}

/** What every answer may end with: the place's page, then the stay and the affiliate note */
const FOOTER_KEYS = ['page', 'note', 'stay', 'stay_note']
const pageLine = (d, label = 'OKstays page') => (d.page ? ['', `${label}: ${d.page}`] : [])

/** "good: nothing...; fair: one thing..." -> "Good means nothing.... Fair means one thing...." (other wording as it came) */
function outlookKey(text) {
  const parts = String(text).replace(/\.$/, '').split(/;\s*/)
  if (!parts.every((p) => /^\w+: /.test(p))) return `Outlooks: ${text}`
  return `${parts.map((p) => p.replace(/^(\w+): /, (m, w) => `${cap(w)} means `)).join('. ')}.`
}

function fmtSleep(d) {
  const out = [`# Sleep forecast: ${d.name || `place ${d.id}`}`]
  const top = [d.destination, d.best_time].filter(Boolean)
  if (top.length) out.push(top.join(' · '))
  if (d.your_stay) out.push('', `## Your stay${d.stay ? `: ${stayText(d.stay)}` : ''}`, ...stayForecast(d.your_stay))
  if (d.months?.length) {
    out.push('', '## Month by month')
    for (const level of [...new Set(d.months.map((m) => m.nights).filter(Boolean))]) {
      out.push(`- ${cap(level)} nights: ${monthRuns(d.months.filter((m) => m.nights === level).map((m) => m.month))}`)
    }
    const loud = d.months.filter((m) => m.festival_nights?.length)
    if (loud.length) out.push(`- Festival nights: ${loud.map((m) => `${m.month} (${m.festival_nights.join(', ')})`).join('; ')}`)
    if (d.outlook_key) out.push(outlookKey(d.outlook_key))
  }
  if (d.notes?.length) out.push('', '## Through the year', ...d.notes.map((n) => `- ${n}`))
  if (d.festivals?.length) {
    out.push('', '## Festivals')
    for (const f of d.festivals) {
      const away = typeof f.km_away === 'number' ? ` (${f.km_away} km away)` : ''
      const what = f.nights ? `: ${f.nights}${/[.!?]$/.test(f.nights) ? '' : '.'}` : ''
      out.push(`- ${f.name}${f.dates ? `, ${f.dates}` : ''}${away}${what}${f.source ? ` Source: ${f.source}` : ''}`)
    }
  }
  if (d.sources) out.push('', d.sources)
  const known = new Set(['id', 'name', 'destination', 'best_time', 'your_stay', 'months', 'outlook_key', 'notes', 'festivals', 'sources', ...FOOTER_KEYS])
  out.push(...otherFields(d, known), ...pageLine(d))
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

function fmtCheck(d) {
  const out = [`# Before you book: ${d.name || `place ${d.id}`}`]
  const top = [d.location, `Comfort Score ${cs(d.comfort_score)}/10`, d.rank_line]
  if (usd(d.price_usd)) top.push(`${usd(d.price_usd)} a night (indicative)`)
  out.push(top.filter(Boolean).join(' · '))
  if (d.stay) out.push(`Stay: ${stayText(d.stay)}`)
  if (d.checklist?.length) out.push('', '## Checklist', ...d.checklist.map((c) => `- ${c}`))
  if (Array.isArray(d.serious_reports)) {
    out.push('', d.serious_reports.length ? '## Checked serious guest reports' : 'Checked serious guest reports: none on record.')
    for (const c of d.serious_reports) out.push(`- ${c.label}${c.why ? `: ${c.why}` : ''}`)
  }
  const signals = (title, list) => {
    if (!list?.length) return
    out.push('', `## ${title}`)
    for (const s of list) out.push(`- ${s.label} ${s.not_offered ? 'not offered' : typeof s.score === 'number' ? sc(s.score) : 'no score'}${s.why ? `: ${s.why}` : ''}`)
  }
  signals('Must-haves', d.must_haves)
  signals('What guests complain about', d.complaints)
  const s = d.sleep
  if (s) {
    out.push('', '## Sleep on your dates')
    if (s.unavailable) out.push(s.unavailable)
    // the checklist already carries the outlook, its summary and what to do
    else out.push(...stayForecast(s, { summary: !d.checklist?.length }), ...(s.best_time ? [`Through the year: ${s.best_time}`] : []))
  }
  const known = new Set(['id', 'name', 'location', 'comfort_score', 'rank_line', 'price_usd', 'checklist', 'serious_reports', 'must_haves',
    'complaints', 'sleep', 'city_tax', ...FOOTER_KEYS])
  out.push(...otherFields(d, known), ...pageLine(d))
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

/** get_hotel's fields (fmtHotel shows them or leaves them out on purpose), so a place's answer adds only what's new */
const HOTEL_KEYS = ['id', 'name', 'location', 'district', 'address', 'description', 'image', 'price_usd', 'guest_rating', 'reviews',
  'comfort_score', 'comfort_score_note', 'kind', 'city_rank', 'city_hotels', 'in_rankings', 'not_ranked_because', 'city_tax', 'evidence',
  'score_breakdown', 'rank_line', 'filters', 'asked_about', 'focus', 'must_haves', 'strengths', 'full_detail', 'caveats', 'area', 'city_page']

/** The booking site a link is on, by its address */
const SITES = [[/(^|\.)booking\.com$/, 'Booking.com'], [/(^|\.)agoda\.[a-z.]+$/, 'Agoda'], [/(^|\.)(trip|ctrip)\.com$/, 'Trip.com'],
  [/(^|\.)expedia\.[a-z.]+$/, 'Expedia'], [/(^|\.)hotels\.com$/, 'Hotels.com']]
function siteName(url) {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return SITES.find(([rx]) => rx.test(host))?.[1]
  } catch {
    return undefined
  }
}

/**
 * check_listing (MCP 4.7): the link it matched (matched_from), then get_hotel's summary of the place, shown as okstays hotel
 * shows it. A link OKstays can't match is the server's error (exit 2), which says to search by name instead.
 */
function fmtListing(d, asked) {
  const from = typeof d.matched_from === 'string' ? d.matched_from : asked
  const site = siteName(from)
  if (!d.name) return [`# That ${site ? `${site} ` : ''}link`, ...otherFields(d, new Set(FOOTER_KEYS)), ...pageLine(d)].join('\n') + footer(d)
  const out = [`That ${site ? `${site} ` : ''}link is this OKstays place:`]
  if (from) out.push(`Matched from: ${from}`)
  // fmtHotel ends with the page and the notes; anything newer than get_hotel's summary goes before the notes
  out.push('', fmtHotel({ ...d, note: undefined, stay_note: undefined }), ...otherFields(d, new Set(['matched_from', ...HOTEL_KEYS, ...FOOTER_KEYS])))
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

/**
 * room_request (MCP 4.7): what guests report there, then the message in the place's language (or the one asked for) and in
 * English, each under its language; or, where guests report nothing a request would fix, the server's note saying so.
 */
function fmtRoom(d) {
  const out = [`# What to ask ${d.name || 'the place'} after booking`]
  const messages = Array.isArray(d.messages) ? d.messages.filter((m) => m && (m.text || typeof m === 'string')) : []
  if (!messages.length) {
    // request: null: nothing to ask for, and its note says where to look instead
    out.push(cliWords(d.note || 'Guests report nothing here that needs a special request.'))
    out.push(...otherFields(d, new Set(['id', 'name', 'request', 'reasons', 'messages', ...FOOTER_KEYS])), ...pageLine(d))
    return out.join('\n') + footer({ stay_note: d.stay_note })
  }
  out.push(d.how_to_send || 'Send it after booking, through the booking site\'s messages to the property.')
  if (d.language_note) out.push(d.language_note)
  const reasons = (Array.isArray(d.reasons) ? d.reasons : []).filter(Boolean).map(String)
  if (reasons.length) out.push('', 'Why:', ...reasons.map((r) => `- ${r}`))
  for (const m of messages) out.push('', `## ${typeof m === 'string' ? 'Message' : m.label || LANG_NAME[m.lang] || m.lang || 'Message'}`, typeof m === 'string' ? m : m.text)
  out.push(...otherFields(d, new Set(['id', 'name', 'reasons', 'messages', 'how_to_send', 'language_note', ...FOOTER_KEYS])), ...pageLine(d))
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

const LANG_NAME = { en: 'English', es: 'Spanish', fr: 'French', it: 'Italian', pt: 'Portuguese', 'pt-BR': 'Portuguese (Brazil)', de: 'German', nl: 'Dutch' }
const lower1 = (s) => String(s).charAt(0).toLowerCase() + String(s).slice(1)
const bullets = (list) => (Array.isArray(list) ? list : []).filter((x) => !empty(x)).map((x) => `- ${itemLine(x)}`)

/**
 * fix_my_stay (MCP 4.7): the message for staff (in the local language, with its English), the first hour, the booking site,
 * no room on arrival (that problem only), the card, the country's complaint routes with their sources, and where to report
 * something serious privately. General information, not legal advice: the server's note says so and closes the answer.
 */
function fmtFix(d, problem, country) {
  const out = [`# Fix my stay: ${typeof d.problem === 'string' ? d.problem : problem}`, country]
  const m = d.message
  if (typeof m === 'string') out.push('', '## Say this at reception', m)
  else if (m && m.text) {
    const language = m.label || LANG_NAME[m.lang] || m.lang
    out.push('', `## Say this at reception${language && m.lang !== 'en' ? ` (${language})` : ''}`, m.text)
    if (m.english && m.lang !== 'en') out.push(`In English: ${m.english}`)
  }
  const section = (title, list) => {
    const lines = bullets(list)
    if (lines.length) out.push('', `## ${title}`, ...lines)
  }
  section('In the first hour', d.first_hour)
  section('No room for you on arrival', d.no_room)
  section('Through the booking site', d.booking_site)
  section('If you paid by card', d.card)
  const routes = (Array.isArray(d.complaint_routes) ? d.complaint_routes : []).filter((r) => r && typeof r === 'object')
  if (routes.length) {
    out.push('', '## Where to complain')
    routes.forEach((r, k) => {
      if (k) out.push('')
      if (r.title) out.push(`${r.title}:`)
      out.push(...bullets(r.points))
      const sources = (r.sources || []).filter((x) => x && x.url).map((x) => (x.name ? `${x.name} (${x.url})` : x.url))
      if (sources.length) out.push(`Source${sources.length === 1 ? '' : 's'}: ${sources.join('; ')}`)
    })
  }
  const pr = d.private_report
  if (pr && typeof pr === 'object' && pr.email) {
    const kinds = (pr.kinds || []).map(lower1)
    out.push('', '## Something serious', `${kinds.length ? `For ${and(kinds, 'or')}, report` : 'Report'} it privately to OKstays: ${pr.email}`)
    out.push(...otherFields(pr, new Set(['email', 'kinds'])).filter((l) => l !== ''))
  }
  const known = new Set(['problem', 'message', 'first_hour', 'no_room', 'booking_site', 'card', 'complaint_routes', 'private_report', ...FOOTER_KEYS])
  out.push(...otherFields(d, known), ...pageLine(d, 'More on OKstays'))
  return out.join('\n') + footer({ note: d.note, stay_note: d.stay_note })
}

// ── commands ────────────────────────────────────────────────────────────────────────────────────────────────────
const quote = (s) => (/^[\w.,:/-]+$/.test(s) ? s : `"${String(s).replace(/"/g, '\\"')}"`)

async function run(argv) {
  const { positional, opts } = parseArgs(argv)
  if (opts.version) return VERSION
  const [cmd, ...rest] = positional
  if (opts.help || !cmd || cmd === 'help') return HELP
  const show = (fmt) => (d) => (opts.json ? JSON.stringify(d, null, 2) : fmt(d))

  switch (cmd) {
    case 'search': {
      const location = rest.join(' ').trim()
      if (!location) throw new CliError('Give a destination, e.g. okstays search lisbon. See okstays cities.')
      let near_lat, near_lng
      if (opts.near !== undefined) {
        const m = String(opts.near).match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)
        if (!m) throw new CliError('--near must be "lat,lng", e.g. --near 41.4036,2.1744.')
        ;[near_lat, near_lng] = [Number(m[1]), Number(m[2])]
      }
      const args = defined({
        location, persona: opts.style, property_type: opts.kind, tags: needs(opts.need), max_price: num(opts, 'max-price', { min: 0 }),
        min_score: num(opts, 'min-score', { min: 0, max: 10 }), district: opts.area, near_lat, near_lng,
        radius_km: num(opts, 'radius', { min: 0.1 }), sort_by: opts.sort, hotel_name: opts.name,
        limit: num(opts, 'limit', { min: 1, max: 10, int: true }), page: num(opts, 'page', { min: 1, max: 5, int: true }), ...stay(opts),
      })
      const rerun = ['okstays search', ...argv.filter((a, i) => a !== '--page' && argv[i - 1] !== '--page' && !a.startsWith('--page=') && a !== 'search').map(quote)].join(' ')
      return show((d) => fmtSearch(d, rerun, args.limit || 10))(await callTool('search_hotels', args))
    }
    case 'hotel': {
      const args = defined({ hotel_id: hotelId(rest[0]), detail: opts.full ? 'full' : undefined, focus: needs([...(opts.focus || []), ...(opts.need || [])]), ...stay(opts) })
      return show(fmtHotel)(await callTool('get_hotel', args))
    }
    case 'compare': {
      const ids = rest.flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean)
      if (ids.length < 2 || ids.length > 4) throw new CliError('Give two to four place ids, e.g. okstays compare 9650857 1242978.')
      ids.forEach((id) => hotelId(id, 'place ids'))
      return show(fmtCompare)(await callTool('compare_hotels', defined({ hotel_ids: ids, ...stay(opts) })))
    }
    case 'similar': {
      const args = defined({ hotel_id: hotelId(rest[0]), cheaper_only: opts.cheaper || undefined, max_price: num(opts, 'max-price', { min: 0 }),
        limit: num(opts, 'limit', { min: 1, max: 10, int: true }), ...stay(opts) })
      return show(fmtSimilar)(await callTool('find_similar_hotels', args))
    }
    case 'city':
    case 'overview': {
      const location = rest.join(' ').trim()
      if (!location) throw new CliError('Give a destination, e.g. okstays city lisbon.')
      return show(fmtCity)(await callTool('get_city_overview', defined({ location, ...stay(opts) })))
    }
    case 'cities':
      return show(fmtCities)(await callTool('list_cities', defined({ country: opts.country || (rest.length ? rest.join(' ') : undefined) })))
    case 'filters':
      return show(fmtFilters)(await callTool('get_filters', {}))
    case 'plan':
    case 'trip': {
      const args = defined({
        stops: parseStops(rest.join(' ')), start_date: date(opts, 'start'), persona: opts.style, property_type: opts.kind, tags: needs(opts.need),
        max_price: num(opts, 'max-price', { min: 0 }), min_score: num(opts, 'min-score', { min: 0, max: 10 }),
        adults: num(opts, 'adults', { min: 1, max: 8, int: true }), alternatives: num(opts, 'alternatives', { min: 0, max: 3, int: true }),
      })
      return show(fmtPlan)(await callTool('plan_trip', args))
    }
    case 'sleep':
    case 'forecast':
      return show(fmtSleep)(await callTool('sleep_forecast', defined({ hotel_id: hotelId(rest[0], 'a place id', 'sleep'), ...stay(opts) })))
    case 'check': {
      const id = hotelId(rest[0], 'a place id', 'check')
      const dates = stay(opts)
      if (!dates.checkin) throw new CliError(`Give the stay: okstays check ${id} --checkin YYYY-MM-DD --checkout YYYY-MM-DD.`)
      return show(fmtCheck)(await callTool('check_before_booking', defined({ hotel_id: id, ...dates })))
    }
    case 'listing':
    case 'link': {
      // an unquoted link with a space in it arrives in pieces: put it back together
      const url = listingUrl(rest.join(''))
      return show((d) => fmtListing(d, url))(await callTool('check_listing', defined({ url, ...stay(opts) })))
    }
    case 'room':
      return show(fmtRoom)(await callTool('room_request', defined({ hotel_id: hotelId(rest[0], 'a place id', 'room'), language: lang(opts) })))
    case 'fix': {
      const problem = problemId(rest[0])
      const country = String(opts.country ?? rest.slice(1).join(' ')).trim()
      if (!country) throw new CliError(`Give the country of the stay: okstays fix ${problem} --country Spain.`)
      return show((d) => fmtFix(d, problem, country))(await callTool('fix_my_stay', defined({ problem, country, language: lang(opts) })))
    }
    default:
      throw new CliError(`Unknown command "${cmd}". See okstays --help.`)
  }
}

run(process.argv.slice(2)).then(
  (out) => process.stdout.write(`${fromCli(out)}\n`),
  (e) => {
    process.stderr.write(`okstays: ${e instanceof CliError ? e.message : e?.stack || e}\n`)
    process.exit(e instanceof CliError ? e.code : 1)
  },
)
