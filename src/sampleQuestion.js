// The one real question the landing page lets a visitor try: u6-q15 from
// content/questions/unit-6.js, with its stimulus u6-plessy. It is copied here
// rather than imported so the landing page doesn't ship a whole unit's
// questions. sampleQuestion.test.js checks the copy still matches the source.
//
// The choices are shown in this fixed order, with the right answer in B:
// a right answer in A would make the first tap a giveaway.

export const SAMPLE_UNIT_ID = 6

export const SAMPLE_QUESTION = {
  id: 'u6-q15',
  stimulus: {
    id: 'u6-plessy',
    intro: 'Justice John Marshall Harlan, dissenting opinion in Plessy v. Ferguson, 1896',
    body: '“Our Constitution is color-blind, and neither knows nor tolerates classes among citizens. In respect of civil rights, all citizens are equal before the law.”',
    citation: 'Plessy v. Ferguson, 163 U.S. 537 (1896), Harlan, J., dissenting',
  },
  prompt: 'Harlan’s view was later reflected in which ruling?',
  choices: [
    'Dred Scott v. Sandford (1857)',
    'Brown v. Board of Education (1954)',
    'Korematsu v. United States (1944)',
    'Schenck v. United States (1919)',
  ],
  answerIndex: 1,
  explanation: 'Brown v. Board rejected “separate but equal” in public schools.',
}
