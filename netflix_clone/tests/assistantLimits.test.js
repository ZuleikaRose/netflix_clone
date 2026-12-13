import { expect, jest, test } from '@jest/globals'
import { fitsLimits, minutesOf, pickWithinLimits } from '../../supabase/functions/assistant/limits.mjs'

const titles = [
  { id: 'after-dark', type: 'movie', runtime: '1h 52m' },
  { id: 'the-signal', type: 'movie', runtime: '2h 4m' },
  { id: 'dead-reckoning', type: 'movie', runtime: '2h 11m' },
  { id: 'night-shift', type: 'show', runtime: null, seasons: 3 },
]
const picks = (...ids) => ids.map((id) => ({ id, reason: `Why ${id}` }))
const answer = (ids, limits = {}, note = 'A note') => ({ maxMinutes: null, minMinutes: null, ...limits, picks: picks(...ids), note })
const idsOf = (result) => result.picks.map((p) => p.id)

test.each([['1h 52m', 112], ['2h', 120], ['45m', 45], ['', null], [null, null], ['soon', null]])('minutesOf(%p) is %p', (runtime, minutes) => {
  expect(minutesOf(runtime)).toBe(minutes)
})

test('limits include their own length and leave out unknown lengths', () => {
  const twoHours = { type: 'movie', runtime: '2h' }
  expect(fitsLimits(twoHours, { maxMinutes: 120, minMinutes: null })).toBe(true)
  expect(fitsLimits(twoHours, { maxMinutes: 119, minMinutes: null })).toBe(false)
  expect(fitsLimits(twoHours, { maxMinutes: null, minMinutes: 121 })).toBe(false)
  expect(fitsLimits({ type: 'movie', runtime: null }, { maxMinutes: 120, minMinutes: null })).toBe(false)
  expect(fitsLimits(titles[3], { maxMinutes: 120, minMinutes: null })).toBe(false)
  expect(fitsLimits(titles[3], { maxMinutes: null, minMinutes: null })).toBe(true)
  expect(fitsLimits(titles[3], { maxMinutes: 0, minMinutes: 0 })).toBe(true)
})

test('asks again with only the titles that fit when a pick is too long', async () => {
  const ask = jest.fn()
    .mockResolvedValueOnce(answer(['after-dark', 'dead-reckoning', 'the-signal'], { maxMinutes: 120 }, 'All under two hours'))
    .mockResolvedValueOnce(answer(['after-dark'], { maxMinutes: 120 }, 'One tense pick'))
  const result = await pickWithinLimits(titles, ask)
  expect(ask).toHaveBeenCalledTimes(2)
  expect(ask.mock.calls[1][0].map((t) => t.id)).toEqual(['after-dark'])
  expect(result).toEqual({ picks: picks('after-dark'), note: 'One tense pick', noneFit: false })
})

test('the second answer is held to the first limit too, and its note goes with the dropped pick', async () => {
  const ask = jest.fn()
    .mockResolvedValueOnce(answer(['dead-reckoning'], { maxMinutes: 120 }))
    .mockResolvedValueOnce(answer(['dead-reckoning', 'after-dark'], {}, 'Two tense films'))
  expect(await pickWithinLimits(titles, ask)).toEqual({ picks: picks('after-dark'), note: null, noneFit: false })
})

test('one request is enough when every pick fits, dropping invented and repeated ids', async () => {
  const ask = jest.fn().mockResolvedValue(answer(['after-dark', 'made-up', 'after-dark'], { maxMinutes: 120 }))
  expect(idsOf(await pickWithinLimits(titles, ask))).toEqual(['after-dark'])
  expect(ask).toHaveBeenCalledTimes(1)
})

test('without a limit, shows and long movies stay', async () => {
  const ask = jest.fn().mockResolvedValue(answer(['night-shift', 'dead-reckoning']))
  expect(idsOf(await pickWithinLimits(titles, ask))).toEqual(['night-shift', 'dead-reckoning'])
  expect(ask).toHaveBeenCalledTimes(1)
})

test.each([[['after-dark']], [[]], [['made-up']]])('no title of the right length (Claude picked %p): no picks and no second request', async (chosen) => {
  const ask = jest.fn().mockResolvedValue(answer(chosen, { maxMinutes: 30 }))
  expect(await pickWithinLimits(titles, ask)).toEqual({ picks: [], note: null, noneFit: true })
  expect(ask).toHaveBeenCalledTimes(1)
})

test('no answer from Claude is passed on', async () => {
  expect(await pickWithinLimits(titles, async () => null)).toBeNull()
})
