// Unit 1: 1491–1607
//
// How to review this file
// - Each source set has a short excerpt or summary, a citation, and 2–4
//   questions about it.
// - `answer` is the letter of the correct choice (A, B, C or D).
//   Students see the choices in a shuffled order, so it does not matter
//   which letter holds the right answer here.
// - `diagnostic: true` puts the question in the free 10-question diagnostic.
// - Quoted excerpts are from public-domain sources (translations before 1929
//   or U.S. government documents). Check each quote against its source before
//   launch. Tables and summaries marked "Prepared for Cramless" are original.
// - Run `npm run seed` after editing to check the file and rebuild
//   supabase/seed.sql.

export default [
  {
    id: 'u1-columbus',
    intro: 'Christopher Columbus, journal entry about the Taíno people he met, 11 October 1492',
    body: '“They should be good servants and intelligent, for I observed that they quickly took in what was said to them, and I believe that they would easily be made Christians, as it appeared to me that they had no religion.”',
    citation: 'The Journal of Christopher Columbus, translated by Clements R. Markham (1893)',
    questions: [
      {
        id: 'u1-q01',
        prompt: 'The excerpt best reflects which Spanish goal in the Americas?',
        choices: [
          'Building trade partnerships with Native peoples as equals',
          'Gaining labor and religious converts from Native peoples',
          'Finding a northwest water route to Asia',
          'Settling families from Spain on small farms',
        ],
        answer: 'B',
        explanation: 'Columbus sees the Taíno as future “servants” and Christians. Labor and conversion were central Spanish aims, alongside wealth.',
        diagnostic: true,
      },
      {
        id: 'u1-q02',
        prompt: 'The attitudes in the excerpt most directly contributed to which development in Spanish America?',
        choices: [
          'The encomienda system, which forced Native people to work for Spanish colonists',
          'The Mayflower Compact, which set up self-government',
          'The Half-Way Covenant, which loosened church membership rules',
          'The headright system, which gave land to those who paid for servants’ passage',
        ],
        answer: 'A',
        explanation: 'The encomienda gave Spanish colonists the right to Native labor and tribute in return for promising to teach Christianity.',
      },
      {
        id: 'u1-q03',
        prompt: 'Which factor did the most to reduce the Native population of the Caribbean in the decades after 1492?',
        choices: [
          'Large-scale migration of Native people to Europe',
          'Wars between Native peoples over European trade goods',
          'Diseases such as smallpox, to which Native people had no immunity',
          'Famine caused by the arrival of European crops',
        ],
        answer: 'C',
        explanation: 'Forced labor and violence took many lives, but epidemic disease caused the greatest population collapse.',
      },
    ],
  },
  {
    id: 'u1-las-casas',
    intro: 'Bartolomé de las Casas, Spanish priest and former encomienda holder, 1542',
    body: '“Into these sheep, so gentle and endowed by their Maker and Creator with so many qualities, the Spaniards entered as soon as they knew them, like wolves, tigers, and lions which had been starving for many days.”',
    citation: 'Bartolomé de las Casas, A Short Account of the Destruction of the Indies (finished December 1542, printed 1552), public-domain English translation',
    questions: [
      {
        id: 'u1-q04',
        prompt: 'Las Casas most likely wrote this account in order to',
        choices: [
          'encourage more Spaniards to move to the Americas',
          'persuade the Spanish Crown to reform the treatment of Native peoples',
          'argue that Native peoples could not become Christians',
          'support the transfer of Caribbean colonies to France',
        ],
        answer: 'B',
        explanation: 'Las Casas wrote to expose abuses and pressed the Crown to stop them. His advocacy at court helped bring about the New Laws of November 1542, which limited the encomienda. He finished this account a month later; it was printed in 1552.',
      },
      {
        id: 'u1-q05',
        prompt: 'Which debate in 16th-century Spain is most directly related to the excerpt?',
        choices: [
          'Whether Spain should go to war with England over trade',
          'Whether Native Americans were fully human and how they should be treated',
          'Whether colonies should be governed by elected assemblies',
          'Whether Spain should allow Protestants to settle in New Spain',
        ],
        answer: 'B',
        explanation: 'In the Valladolid debate (1550–1551), Las Casas argued against Juan Ginés de Sepúlveda, who claimed Native peoples were “natural slaves.”',
      },
      {
        id: 'u1-q06',
        prompt: 'As Native populations declined, Spanish colonists increasingly turned to which labor source?',
        choices: [
          'Indentured servants from England',
          'Enslaved Africans brought across the Atlantic',
          'Wage workers recruited from Asia',
          'Convicts transported from Spanish prisons',
        ],
        answer: 'B',
        explanation: 'The demand for labor on plantations and in mines drove the growth of the Atlantic slave trade into Spanish and Portuguese colonies.',
      },
    ],
  },
  {
    id: 'u1-exchange',
    intro: 'Selected items in the Columbian Exchange',
    body: 'From the Americas to Europe, Africa and Asia: maize (corn), potatoes, tomatoes, cacao, tobacco.\nFrom Europe, Africa and Asia to the Americas: horses, cattle, pigs, wheat, sugarcane, smallpox, measles.',
    citation: 'Prepared for Cramless',
    questions: [
      {
        id: 'u1-q07',
        prompt: 'The movement of maize and potatoes from the Americas most directly led to which change in Europe?',
        choices: [
          'A decline in trade with Asia',
          'Population growth supported by more calories per acre',
          'The end of feudal landholding',
          'The abandonment of wheat farming',
        ],
        answer: 'B',
        explanation: 'High-yield American crops improved diets and helped European and African populations grow.',
      },
      {
        id: 'u1-q08',
        prompt: 'The arrival of horses in North America most changed the way of life of which group?',
        choices: [
          'Peoples of the Great Plains, who used horses for hunting buffalo and for war',
          'Pueblo peoples of the Southwest, who gave up irrigated farming',
          'Peoples of the Northeast, who stopped building longhouses',
          'Peoples of the Pacific Northwest, who stopped fishing',
        ],
        answer: 'A',
        explanation: 'Horses made Plains peoples far more mobile and reshaped buffalo hunting, trade and warfare.',
      },
      {
        id: 'u1-q09',
        prompt: 'The movement of sugarcane to the Americas is most closely linked to which development?',
        choices: [
          'The growth of small family farms in the Caribbean',
          'The rise of plantation economies based on enslaved African labor',
          'The decline of European demand for sweeteners',
          'The founding of Puritan settlements in New England',
        ],
        answer: 'B',
        explanation: 'Sugar was grown on large plantations that depended on the labor of enslaved Africans, especially in the Caribbean and Brazil.',
      },
    ],
  },
  {
    id: 'u1-native-societies',
    intro: 'North American societies before 1492',
    body: 'Southwest: Pueblo peoples grew maize, beans and squash with irrigation and built multi-story adobe dwellings.\nGreat Basin and Great Plains: many peoples moved with the seasons, hunting and gathering.\nNortheast: peoples such as the Haudenosaunee (Iroquois) combined farming with hunting and lived in villages of longhouses.\nPacific Northwest: peoples built permanent villages supported by fishing, especially salmon.',
    citation: 'Prepared for Cramless',
    questions: [
      {
        id: 'u1-q10',
        prompt: 'The differences described in the summary are best explained by',
        choices: [
          'the influence of Spanish missionaries before 1492',
          'Native peoples adapting to different environments and resources',
          'the spread of European livestock across the continent',
          'a single political empire that ruled all of North America',
        ],
        answer: 'B',
        explanation: 'Native societies developed in response to local climate and resources, which is why they differed so much.',
      },
      {
        id: 'u1-q11',
        prompt: 'The spread of maize cultivation into the Southwest most directly encouraged',
        choices: [
          'societies that relied entirely on fishing',
          'settled villages and more complex social structures',
          'the use of horses for farming',
          'the decline of trade between Native peoples',
        ],
        answer: 'B',
        explanation: 'A reliable food supply from maize let people stay in one place, which supported larger villages and more complex societies.',
      },
      {
        id: 'u1-q12',
        prompt: 'Which statement about Pacific Northwest societies is supported by the summary?',
        choices: [
          'They could build permanent villages without relying on farming.',
          'They depended on buffalo for most of their food.',
          'They were the first to use irrigation in North America.',
          'They moved constantly because resources were scarce.',
        ],
        answer: 'A',
        explanation: 'Rich fishing, especially salmon, let Pacific Northwest peoples live in permanent villages even without large-scale farming.',
      },
    ],
  },
  {
    id: 'u1-requerimiento',
    intro: 'The Requerimiento, a statement Spanish conquistadors were ordered to read to Native peoples, 1513',
    body: '“But if you do not do this … we shall powerfully enter into your country, and shall make war against you in all ways and manners that we can, and shall subject you to the yoke and obedience of the Church and of their Highnesses.”',
    citation: 'The Requerimiento (1513), translation in Arthur Helps, The Spanish Conquest in America (1855)',
    questions: [
      {
        id: 'u1-q13',
        prompt: 'The Requerimiento was mainly used to',
        choices: [
          'offer Native peoples equal citizenship in Spain',
          'give a religious and legal justification for conquest',
          'end the practice of forced labor in New Spain',
          'negotiate trade agreements between Spain and Native nations',
        ],
        answer: 'B',
        explanation: 'Spain claimed authority from the Church to conquer. Reading the demand, often in Spanish to people who could not understand it, was treated as legal cover for war.',
      },
      {
        id: 'u1-q14',
        prompt: 'Spanish colonial society that developed in the 1500s is best described as',
        choices: [
          'a society with no social ranking among settlers',
          'a rigid hierarchy based on birthplace and ancestry, known as the casta system',
          'a society run mainly by elected town meetings',
          'a society in which Native peoples kept full control of their land',
        ],
        answer: 'B',
        explanation: 'The casta system ranked people by their mix of Spanish, Native and African ancestry, with Spanish-born people at the top.',
      },
      {
        id: 'u1-q15',
        prompt: 'Compared with the Spanish, early French colonizers in North America were more likely to',
        choices: [
          'build large plantations worked by Native laborers',
          'form trading partnerships and alliances with Native peoples',
          'forbid any contact with Native peoples',
          'send large numbers of families to farm the land',
        ],
        answer: 'B',
        explanation: 'The French focused on the fur trade, which depended on trade, alliances and often intermarriage with Native peoples.',
      },
    ],
  },
]
