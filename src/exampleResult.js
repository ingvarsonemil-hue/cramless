// The example diagnostic result in the landing page hero. One entry per unit:
// how many diagnostic questions it gets, how many were missed, and its place in
// "Where to start". exampleResult.test.js checks all of it against the real
// question files and the ranking in src/study/plan.js, so the landing page
// never shows a result the diagnostic can't give.
export const EXAMPLE_RESULT = [
  { unitId: 1, asked: 1, missed: 0 },
  { unitId: 2, asked: 1, missed: 0 },
  { unitId: 3, asked: 1, missed: 1, rank: 1 },
  { unitId: 4, asked: 1, missed: 0 },
  { unitId: 5, asked: 1, missed: 1, rank: 2 },
  { unitId: 6, asked: 1, missed: 0 },
  { unitId: 7, asked: 2, missed: 2, rank: 3 },
  { unitId: 8, asked: 1, missed: 0 },
  { unitId: 9, asked: 1, missed: 0 },
]
