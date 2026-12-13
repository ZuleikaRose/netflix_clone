import { expect, test } from '@jest/globals'
import { describingWords, readRequest } from '../src/data/requestWords.js'

test.each([
  ['Something tense under two hours', { genres: ['Thriller'], type: null, maxMinutes: 120, minMinutes: null }],
  ['A funny show to unwind with', { genres: ['Comedy'], type: 'show', maxMinutes: null, minMinutes: null }],
  ['a scary movie, less than 90 minutes', { genres: ['Horror'], type: 'movie', maxMinutes: 90, minMinutes: null }],
  ['A movie longer than two and a half hours', { genres: [], type: 'movie', maxMinutes: null, minMinutes: 150 }],
  ['under an hour and a half', { genres: [], type: null, maxMinutes: 90, minMinutes: null }],
  ['algo divertido de menos de 100 minutos', { genres: ['Comedy'], type: null, maxMinutes: 100, minMinutes: null }],
  ['una película de terror de más de dos horas', { genres: ['Horror'], type: 'movie', maxMinutes: null, minMinutes: 120 }],
  ['Something the whole family can watch', { genres: ['Family'], type: null, maxMinutes: null, minMinutes: null }],
  ['a movie or a series', { genres: [], type: null, maxMinutes: null, minMinutes: null }],
])('readRequest(%p)', (request, expected) => {
  expect(readRequest(request)).toEqual(expected)
})

test.each([
  ['a movie under two and a half hours', []],
  ['shows over two hours', []],
  ['una película de más de dos horas', []],
  ['a movie with robots', ['robots']],
])('describingWords(%p)', (request, expected) => {
  expect(describingWords(request)).toEqual(expected)
})
