// Running-time limits for the assistant. Claude reads the limit out of the request ("under two hours" → 120), in any
// language; this code, not Claude, decides which titles are within it. Plain JavaScript with no imports, so the Edge
// Function (Deno) and the Jest tests (netflix_clone/tests/assistantLimits.test.js) both load it as it is.

// '1h 52m', '2h' or '45m' → minutes; null for a missing or unreadable running time
export function minutesOf(runtime) {
  const [, h, m] = /^\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*$/.exec(runtime ?? '') ?? []
  return h || m ? Number(h ?? 0) * 60 + Number(m ?? 0) : null
}

const limit = (value) => (Number.isFinite(value) && value > 0 ? value : null)

// A title whose length isn't known (every show: only its seasons are stored) can't be said to fit a limit. The app's
// own word matcher (data/assistant.js) leaves shows out the same way.
export function fitsLimits(title, { maxMinutes, minMinutes }) {
  const max = limit(maxMinutes)
  const min = limit(minMinutes)
  if (max === null && min === null) return true
  const minutes = title.type === 'movie' ? minutesOf(title.runtime) : null
  return minutes !== null && (max === null || minutes <= max) && (min === null || minutes >= min)
}

// `ask(titles)` resolves to Claude's { maxMinutes, minMinutes, picks: [{ id, reason }], note }, or null for no answer.
// When a pick breaks the request's limits, Claude is asked once more with only the titles that fit. Resolves to
// { picks, note, noneFit } or null. The note is null when a pick was dropped, since it may describe or count that
// pick; noneFit says that no title is the length asked for.
export async function pickWithinLimits(titles, ask) {
  const first = await ask(titles)
  if (!first) return null
  const fitting = titles.filter((t) => fitsLimits(t, first))
  if (!fitting.length) return { picks: [], note: null, noneFit: true }
  const known = new Set(titles.map((t) => t.id))
  const allowed = new Set(fitting.map((t) => t.id))
  if (first.picks.every((p) => allowed.has(p.id) || !known.has(p.id))) return only(first, allowed)
  const second = await ask(fitting)
  return second && only(second, allowed)
}

// Only real, allowed titles, each once
function only({ picks, note }, allowed) {
  const seen = new Set()
  const kept = picks.filter((p) => allowed.has(p.id) && !seen.has(p.id) && seen.add(p.id))
  return { picks: kept, note: kept.length === picks.length ? note : null, noneFit: false }
}
