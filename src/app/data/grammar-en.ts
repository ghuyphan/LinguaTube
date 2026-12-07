import { GrammarPattern } from "../models/grammar.model";

// Base curriculum enriched & cleaned for Voca (original A1-C2 tree from Nikola-Ver/English-grammar-tree, MIT License)

export const GRAMMAR_EN: GrammarPattern[] = [
  {
    "id": "en_a1_01",
    "language": "en",
    "pattern": "am / is / are",
    "title": "am / is / are — Present forms of 'to be'",
    "shortExplanation": "Present-tense forms of 'to be' linking a subject to a noun, adjective, or location.",
    "longExplanation": "The verb 'to be' links a subject to a description, identity, or location.\n• am — used only with I (I am a student.)\n• is — used with he, she, it, and singular nouns (She is ready.)\n• are — used with you, we, they, and plural nouns (They are at home.)",
    "formation": "Subject + am / is / are + Noun / Adjective / Place",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I am hungry.",
        "translation": "I'm hungry."
      },
      {
        "sentence": "She is a doctor.",
        "translation": "She's a doctor."
      },
      {
        "sentence": "They are ready.",
        "translation": "They're ready."
      }
    ]
  },
  {
    "id": "en_a1_02",
    "language": "en",
    "pattern": "Negation",
    "title": "Negation with 'to be': am not / isn't / aren't",
    "shortExplanation": "Negates 'to be' in the present tense by placing 'not' after am, is, or are.",
    "longExplanation": "Negation is constructed by adding not: am not, is not, are not.\nShort forms: isn't (= is not), aren't (= are not). Only am not is not reduced to amn't - an exception!",
    "formation": "Subject + am not / isn't (is not) / aren't (are not) + Complement",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I'm not a student.",
        "translation": "I'm not a student."
      },
      {
        "sentence": "He isn't tired.",
        "translation": "He's not tired."
      },
      {
        "sentence": "We aren't ready.",
        "translation": "We're not ready."
      }
    ]
  },
  {
    "id": "en_a1_03",
    "language": "en",
    "pattern": "to be",
    "title": "Questions with 'to be': Am I? / Is she? / Are they?",
    "shortExplanation": "Forms yes/no and wh-questions with 'to be' by placing am, is, or are before the subject.",
    "longExplanation": "In questions, the verb to be is placed before the subject: She is → Is she?\nSpecial questions: question word + to be + subject: Where is he? What is this?\nShort answers: Yes, I am. / No, she isn't",
    "formation": "(Wh-word +) Am / Is / Are + Subject + Complement?",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Are you a student?",
        "translation": "Are you a student?"
      },
      {
        "sentence": "Is it expensive?",
        "translation": "Is it expensive?"
      },
      {
        "sentence": "Where are they?",
        "translation": "Where are they?"
      }
    ]
  },
  {
    "id": "en_a1_04",
    "language": "en",
    "pattern": "Short answers",
    "title": "Short answers: Yes, I am. / No, she isn't.",
    "shortExplanation": "Concise answers to yes/no questions using a pronoun and auxiliary verb; affirmative short answers never contract.",
    "longExplanation": "Short answers use Subject Pronoun + auxiliary verb instead of repeating the whole sentence.\nNever contract an affirmative short answer:\n✓ Yes, I am.   ✗ Yes, I'm.\nNegative short answers usually contract: No, she isn't. / No, they aren't.",
    "formation": "Yes, + Pronoun + am/is/are  |  No, + Pronoun + 'm not / isn't / aren't",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Is she ready? — Yes, she is.",
        "translation": "Is she ready? - Yes."
      },
      {
        "sentence": "Are they your friends? — No, they aren't.",
        "translation": "Are they your friends? - No."
      }
    ]
  },
  {
    "id": "en_a1_05",
    "language": "en",
    "pattern": "Article a / an",
    "title": "Indefinite articles: a / an",
    "shortExplanation": "Indefinite articles used before singular countable nouns when mentioning something non-specific or for the first time.",
    "longExplanation": "a and an are the indefinite article, placed before the first mentioned object in the singular.\nThe choice depends on the sound, not the letter:\n• a - before the consonant sound: a book, a car, a university [ju...]\n• an - before a vowel sound: an apple, an hour [aʊ...], an honest man",
    "formation": "a + consonant sound  |  an + vowel sound (a, e, i, o, u)",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I saw a cat in the garden.",
        "translation": "I saw a cat in the garden."
      },
      {
        "sentence": "She is an engineer.",
        "translation": "She's an engineer."
      },
      {
        "sentence": "It took an hour.",
        "translation": "It took an hour."
      }
    ]
  },
  {
    "id": "en_a1_06",
    "language": "en",
    "pattern": "Article the",
    "title": "Definite article: the",
    "shortExplanation": "Definite article used when both speaker and listener know the exact person, thing, or group being referenced.",
    "longExplanation": "the is used when the speaker and listener know what they are talking about.\nWhen we put the:\n1. The subject has already been mentioned:I saw a cat. The cat was black.\n2. One of a kind: the sun, the moon, the earth\n3. It is clear from the context: Close the window, please.\n4. Superlative: the best, the biggest",
    "formation": "the + Singular / Plural / Uncountable Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "The film we saw was amazing.",
        "translation": "The movie we watched was amazing."
      },
      {
        "sentence": "Could you pass the salt?",
        "translation": "Could you pass the salt?"
      }
    ]
  },
  {
    "id": "en_a1_07",
    "language": "en",
    "pattern": "Zero article",
    "title": "Zero article — when no article is needed",
    "shortExplanation": "Omits 'a/an/the' before plural or uncountable nouns used in a general sense, meals, sports, languages, and most proper names.",
    "longExplanation": "No article is used before:\n• Proper names and most countries: John, London, Japan\n• Languages and academic subjects: English, Vietnamese, biology\n• Sports and games: football, chess, tennis\n• Meals, food, and drinks in general: I like coffee. We had dinner.",
    "formation": "Ø + Plural / Uncountable Noun (general meaning) / Proper Name",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "She speaks Spanish.",
        "translation": "She speaks Spanish."
      },
      {
        "sentence": "He plays basketball every day.",
        "translation": "He plays basketball every day."
      }
    ]
  },
  {
    "id": "en_a1_08",
    "language": "en",
    "pattern": "Present Simple",
    "title": "Present Simple - affirmative sentences",
    "shortExplanation": "Expresses habits, routines, permanent states, and general truths; adds -s/-es for he/she/it.",
    "longExplanation": "Present Simple is used for: habits and regular actions, facts and general truths, schedules.\nFormula: I/you/we/they + infinitive; he/she/it + infinitive+s/es\nRules for writing endings -s/-es:\n• Most verbs: + s → works, plays\n• Ending in -o, -ch, -sh, -s, -ss, -x: + es → goes, watches, washes\n• End with a consonant + -y: -y → ies → studies, tries",
    "formation": "I/You/We/They + Base Verb  |  He/She/It + Verb-s/-es",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I drink coffee every morning.",
        "translation": "I drink coffee every morning."
      },
      {
        "sentence": "She works in a hospital.",
        "translation": "She works in a hospital."
      },
      {
        "sentence": "The Earth goes round the Sun.",
        "translation": "The Earth revolves around the Sun."
      }
    ]
  },
  {
    "id": "en_a1_09",
    "language": "en",
    "pattern": "Present Simple - negation",
    "title": "Present Simple — negation: don't / doesn't",
    "shortExplanation": "Negates Present Simple verbs with don't/doesn't followed by the base verb (without -s).",
    "longExplanation": "Negation is constructed using the auxiliary verb do/does + not:\n• I/you/we/they + don't + infinitive\n• he/she/it + doesn't + infinitive",
    "formation": "I/You/We/They + don't + Base Verb  |  He/She/It + doesn't + Base Verb",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I don't eat meat.",
        "translation": "I don't eat meat."
      },
      {
        "sentence": "He doesn't speak French.",
        "translation": "He doesn't speak French."
      },
      {
        "sentence": "They don't work here.",
        "translation": "They don't work here."
      }
    ]
  },
  {
    "id": "en_a1_10",
    "language": "en",
    "pattern": "Present Simple - questions",
    "title": "Present Simple — questions: Do you? / Does she?",
    "shortExplanation": "Forms Present Simple questions with Do/Does before the subject and the base verb after it.",
    "longExplanation": "Questions: Do/Does + subject + infinitive?\n• I/you/we/they: Do you...?\n• he/she/it: Does she...?\nSpecial questions: question word + do/does + subject + infinitive:\nWhere does she live? What do they do?",
    "formation": "(Wh-word +) Do / Does + Subject + Base Verb?",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Do you speak Russian?",
        "translation": "Do you speak Russian?"
      },
      {
        "sentence": "Does she live nearby?",
        "translation": "Does she live nearby?"
      },
      {
        "sentence": "Where do you work?",
        "translation": "Where do you work?"
      }
    ]
  },
  {
    "id": "en_a1_11",
    "language": "en",
    "pattern": "Stative verbs",
    "title": "Stative verbs — verbs rarely used in Continuous tenses",
    "shortExplanation": "Verbs of thought, feeling, possession, or sense (know, love, want, own) that normally take Simple rather than Continuous forms.",
    "longExplanation": "Some verbs describe a state rather than an action - they are not used in Continuous tenses.\nMain groups:\n• Opinions: know, believe, think, understand, remember, forget\n• Feelings: love, hate, like, want, need, prefer\n• Perception: see, hear, smell, taste, look\n• Being: be, exist, belong, contain, seem, appear",
    "formation": "Subject + Stative Verb (Simple tense, not -ing)",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I understand you. (not: I am understanding)",
        "translation": "I understand you."
      },
      {
        "sentence": "She loves chocolate. (not: is loving)",
        "translation": "She loves chocolate."
      }
    ]
  },
  {
    "id": "en_a1_12",
    "language": "en",
    "pattern": "Personal pronouns",
    "title": "Personal pronouns: I, you, he, she, it, we, they",
    "shortExplanation": "Subject pronouns (I, you, he, she, it, we, they) and object pronouns (me, you, him, her, it, us, them); English clauses require an explicit subject.",
    "longExplanation": "English sentences require an explicit subject pronoun—you cannot omit the subject even when it is obvious from context (say 'It is raining', not 'Is raining').\nSubject forms come before the verb: I, you, he, she, it, we, they.\nObject forms come after a verb or preposition: me, you, him, her, it, us, them.",
    "formation": "Subject: I/you/he/she/it/we/they + Verb + Object: me/you/him/her/it/us/them",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "She is a teacher.",
        "translation": "She's a teacher."
      },
      {
        "sentence": "Tell him the truth.",
        "translation": "Tell him the truth."
      },
      {
        "sentence": "Can you help me?",
        "translation": "Can you help me?"
      }
    ]
  },
  {
    "id": "en_a1_13",
    "language": "en",
    "pattern": "Possessive adjectives",
    "title": "Possessive adjectives: my, your, his, her, its, our, their",
    "shortExplanation": "Determiners placed before a noun to show ownership; they match the owner and do not change for plural nouns.",
    "longExplanation": "Possessive adjectives show ownership and go before the noun.\nImportant: its (without apostrophe) = ownership; it's (with an apostrophe) = it is.\nDo not change in gender and number: my friend / my friends - the same.",
    "formation": "my / your / his / her / its / our / their + Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "This is my phone.",
        "translation": "This is my phone."
      },
      {
        "sentence": "Their dog is cute.",
        "translation": "Their dog is cute."
      },
      {
        "sentence": "The cat hurt its paw.",
        "translation": "The cat injured its paw."
      }
    ]
  },
  {
    "id": "en_a1_14",
    "language": "en",
    "pattern": "Plural of nouns",
    "title": "Plural of nouns",
    "shortExplanation": "Forms plural nouns regularly with -s/-es/-ies/-ves, plus common irregular plurals (children, men, people, sheep).",
    "longExplanation": "Basic rule: add -s.\nSpecial cases:\n• -s, -ss, -sh, -ch, -x, -o: + es → boxes, watches, tomatoes\n• vowel + -y: + s → boys, days\n• consonant + -y: -y → ies → cities, babies\n• -f/-fe: → ves → knives, leaves, wives\nIrregular: child→children, man→men, woman→women, tooth→teeth, foot→feet, mouse→mice, person→people, fish→fish, sheep→sheep",
    "formation": "Noun + -s / -es / -ies / -ves  |  Irregular (child → children)",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "one bus → two buses",
        "translation": "one bus → two buses"
      },
      {
        "sentence": "one child → many children",
        "translation": "one child → many children"
      }
    ]
  },
  {
    "id": "en_a1_15",
    "language": "en",
    "pattern": "This / that / these / those",
    "title": "Demonstratives: this / that / these / those",
    "shortExplanation": "Demonstratives indicating proximity and number: this/these for nearby items, that/those for farther items.",
    "longExplanation": "this (this) - singular + next\nthese (these) - plural + nearby\nthat (that) - singular + far or already known\nthose (those) - plural + far\nAlso used about time: this week (this week), that year (that year).",
    "formation": "this / that + Singular Noun  |  these / those + Plural Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "This is my bag.",
        "translation": "This is my bag."
      },
      {
        "sentence": "Those shoes are expensive.",
        "translation": "Those shoes are expensive."
      },
      {
        "sentence": "What is that?",
        "translation": "What is it?"
      }
    ]
  },
  {
    "id": "en_a1_16",
    "language": "en",
    "pattern": "There is / there are",
    "title": "There is / there are — existence",
    "shortExplanation": "Introduces the existence or presence of something ('there is' for singular/uncountable, 'there are' for plural).",
    "longExplanation": "The construction there is/are means “exists/exist”, “is”.\n• There is + singular noun. number\n• There are + plural noun. number\nNegation: There isn't / There aren't\nQuestion: Is there...? / Are there...?",
    "formation": "There is + Singular/Uncountable Noun  |  There are + Plural Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "There is a cinema near here.",
        "translation": "There is a cinema nearby."
      },
      {
        "sentence": "Are there any shops nearby? — Yes, there are.",
        "translation": "Are there any shops nearby? - Yes."
      }
    ]
  },
  {
    "id": "en_a1_17",
    "language": "en",
    "pattern": "Prepositions of place",
    "title": "Prepositions of place: in, on, at, under, next to, behind, between",
    "shortExplanation": "Prepositions specifying where something is located: in (enclosed), on (surface), at (specific point), under, next to, behind, between.",
    "longExplanation": "Three main prepositions:\n• in = inside something: in the box, in the city, in bed\n• on = on the surface: on the table, on the wall, on the left\n• at = at a specific point: at the station, at home, at school\nOthers: under (under), next to/beside (near), behind (behind), in front of (in front), between (between), opposite (opposite)",
    "formation": "in / on / at / under / next to / behind / between + Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "The keys are on the table.",
        "translation": "The keys are on the table."
      },
      {
        "sentence": "She is in the kitchen.",
        "translation": "She's in the kitchen."
      },
      {
        "sentence": "Meet me at the entrance.",
        "translation": "Meet me at the entrance."
      }
    ]
  },
  {
    "id": "en_a1_18",
    "language": "en",
    "pattern": "Imperative",
    "title": "Imperative — commands and instructions",
    "shortExplanation": "Gives commands, instructions, invitations, or warnings using the bare base verb (or 'Don't + Base Verb').",
    "longExplanation": "Imperative = base form of a verb without a subject.\nNegation: Don't + infinitive\nPlease makes the request politer (at the beginning or end).\nTo include the speaker: Let's + infinitive → Let's go! Let's eat!",
    "formation": "(Please) + Base Verb  |  Don't + Base Verb",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Turn left at the crossroads.",
        "translation": "Turn left at the intersection."
      },
      {
        "sentence": "Don't touch that!",
        "translation": "Don't touch this!"
      },
      {
        "sentence": "Let's have a break.",
        "translation": "Let's take a break."
      }
    ]
  },
  {
    "id": "en_a1_19",
    "language": "en",
    "pattern": "can / can't",
    "title": "can / can't — ability, possibility, and permission",
    "shortExplanation": "Modal verb expressing ability, general possibility, or informal permission/requests ('can' / 'can't').",
    "longExplanation": "can is a modal verb followed directly by a bare infinitive (no 'to'). It expresses:\n1. Ability / Skill: I can play the guitar.\n2. Possibility: It can be dangerous.\n3. Informal permission / requests: Can I use your phone?\nNegative form: can't / cannot.",
    "formation": "Subject + can / can't (cannot) + Base Verb  |  Can + Subject + Base Verb?",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I can speak three languages.",
        "translation": "I speak three languages."
      },
      {
        "sentence": "She can't come today.",
        "translation": "She can't come today."
      },
      {
        "sentence": "Can you help me, please?",
        "translation": "Could you help me?"
      }
    ]
  },
  {
    "id": "en_a1_20",
    "language": "en",
    "pattern": "Question words",
    "title": "Question words: what, where, who, when, how, why, which, whose, how much/many",
    "shortExplanation": "Interrogative words placed at the start of a question to ask for specific information.",
    "longExplanation": "Question words appear at the beginning of the question, followed by an auxiliary verb before the subject.\n• what = what/which\n• where = where/where\n• who = who (question without do: Who lives here?)\n• when = when\n• why = why\n• how = how; how much = how many (uncountable); how many = how many (count); how old = how old; how long = how long",
    "formation": "What / Where / Who / When / Why / How (+ Noun/Adj) + Auxiliary + Subject + Verb?",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Where does she work?",
        "translation": "Where does she work?"
      },
      {
        "sentence": "What time is it?",
        "translation": "What time is it?"
      },
      {
        "sentence": "How many brothers do you have?",
        "translation": "How many brothers do you have?"
      }
    ]
  },
  {
    "id": "en_a1_21",
    "language": "en",
    "pattern": "Quantitative numerals",
    "title": "Cardinal numbers: 1–1,000",
    "shortExplanation": "Cardinal numbers used for counting quantities from 1 to 1,000+.",
    "longExplanation": "Numerals 1–12: special words (one, two, three... twelve).\n13–19: + -teen (thirteen, fourteen... nineteen; exceptions: thirteen, fifteen, eighteen).\nTens: twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety.\nCompounds: 21 = twenty-one (via hyphen).\n100 = a/one hundred; 1000 = a/one thousand.\nAfter hundred/thousand - and (BrE): two hundred and fifty.",
    "formation": "one, two, ..., twenty-one, one hundred, one thousand",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "She is twenty-three years old.",
        "translation": "She is twenty-three years old."
      },
      {
        "sentence": "The ticket costs four hundred pounds.",
        "translation": "The ticket costs four hundred pounds."
      }
    ]
  },
  {
    "id": "en_a1_22",
    "language": "en",
    "pattern": "Ordinal numbers",
    "title": "Ordinal numbers: first, second, third...",
    "shortExplanation": "Ordinal numbers indicating position, rank, or calendar dates, usually preceded by 'the'.",
    "longExplanation": "Ordinal numbers are formed by adding -th: fourth, fifth, sixth...\nExceptions: first (1st), second (2nd), third (3rd), fifth (5th), eighth (8th), ninth (9th), twelfth (12th).\nAlways used with the article the: the first day, the third floor.\nFractions: ½ = a half, ⅓ = a third, ¼ = a quarter.",
    "formation": "the + first / second / third / fourth / ... / twenty-first",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "My office is on the third floor.",
        "translation": "My office is on the third floor."
      },
      {
        "sentence": "Today is the first of March.",
        "translation": "Today is the first of March."
      }
    ]
  },
  {
    "id": "en_a1_23",
    "language": "en",
    "pattern": "Possessive case",
    "title": "Possessive case: 's and s'",
    "shortExplanation": "Shows ownership or association by adding 's to singular/irregular plural nouns and ' to regular plurals ending in -s.",
    "longExplanation": "In English, belonging is expressed by an apostrophe + s:\n• Singular: Tom's book, the dog's tail\n• Plural with -s: apostrophe only: the teachers' room, my parents' house\n• Irregular plural: 's: the children's playground, men's clothes\n• Names ending with -s: James's / James' - both options are correct",
    "formation": "Singular Noun + 's + Noun  |  Plural Noun-s + ' + Noun",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "This is Anna's laptop.",
        "translation": "This is Anna's laptop."
      },
      {
        "sentence": "The children's toys are in the box.",
        "translation": "Children's toys in a box."
      }
    ]
  },
  {
    "id": "en_a1_24",
    "language": "en",
    "pattern": "Prepositions of movement",
    "title": "Prepositions of movement: to, into, out of, up, down, along, across, through",
    "shortExplanation": "Prepositions describing direction or path of motion: to, into, out of, up, down, along, across, through.",
    "longExplanation": "• to = direction to a point: go to work, walk to the park\n• into = movement inward: come into the room, jump into the pool\n• out of = movement outward: get out of the car, take out of the bag\n• up/down = up/down: climb up the hill, walk down the stairs\n• along = along: walk along the river\n• across = across/through: swim across the lake, walk across the road\n• through = through: drive through the tunnel",
    "formation": "Motion Verb + to / into / out of / across / through / along + Place",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "She walked into the room.",
        "translation": "She entered the room."
      },
      {
        "sentence": "He ran across the street.",
        "translation": "He ran across the street."
      },
      {
        "sentence": "We drove through the forest.",
        "translation": "We drove through the forest."
      }
    ]
  },
  {
    "id": "en_a2_01",
    "language": "en",
    "pattern": "Past Simple - regular verbs",
    "title": "Past Simple - regular verbs: +ed",
    "shortExplanation": "Forms the Past Simple of regular verbs by adding -ed (-d, -ied, or doubled consonant + -ed) for completed past actions.",
    "longExplanation": "Past Simple - a completed action in the past with or without a specific tense.\nRules for writing the ending -ed:\n• Most verbs: + ed → worked, played\n• End in -e: + d → loved, used\n• Consonant + -y: -y → ied → studied, tried\n• One vowel + one consonant (short stressed syllable): double the consonant → stopped, planned",
    "formation": "Subject + Verb-ed (all persons)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "She worked all day yesterday.",
        "translation": "She worked all day yesterday."
      },
      {
        "sentence": "They played tennis last Sunday.",
        "translation": "They played tennis last Sunday."
      }
    ]
  },
  {
    "id": "en_a2_02",
    "language": "en",
    "pattern": "Past Simple",
    "title": "Past Simple — irregular verbs",
    "shortExplanation": "High-frequency verbs with unpredictable Past Simple (V2) forms that must be memorized (go → went, see → saw).",
    "longExplanation": "About 200 irregular verbs need to be learned by heart. The most frequent 50 cover ~90% of uses.\nGroups by similarity of changes:\n• AAA (do not change): cut, put, hit, set, let\n• ABA (return to the beginning): run→ran→run, come→came→come\n• ABC (all different): go→went→gone, be→was/were→been",
    "formation": "Subject + Irregular V2 (e.g., went, saw, had, came, bought)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I went to Paris last summer.",
        "translation": "I went to Paris last summer."
      },
      {
        "sentence": "She saw a great film.",
        "translation": "She watched a great movie."
      },
      {
        "sentence": "We had a meeting at 9.",
        "translation": "We had a meeting at 9."
      }
    ]
  },
  {
    "id": "en_a2_03",
    "language": "en",
    "pattern": "Past Simple - negation",
    "title": "Past Simple — negation: didn't + base verb",
    "shortExplanation": "Negates Past Simple verbs using 'didn't' followed by the base infinitive (never V2).",
    "longExplanation": "Form Past Simple negation with didn't (= did not) + base verb for all subjects.\nAlways return the main verb to its base form:\n✓ She didn't go.   ✗ She didn't went.",
    "formation": "Subject + didn't (did not) + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I didn't see him yesterday.",
        "translation": "I didn't see him yesterday."
      },
      {
        "sentence": "She didn't come to work.",
        "translation": "She didn't show up for work."
      }
    ]
  },
  {
    "id": "en_a2_04",
    "language": "en",
    "pattern": "Past Simple - questions",
    "title": "Past Simple - questions: Did you? Where did she go?",
    "shortExplanation": "Forms Past Simple questions with 'Did' before the subject and the base verb after it.",
    "longExplanation": "Question: Did + subject + infinitive?\nSpecial questions: Where/When/What + did + subject + infinitive?",
    "formation": "(Wh-word +) Did + Subject + Base Verb?",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Did you enjoy the film?",
        "translation": "Did you like the movie?"
      },
      {
        "sentence": "Where did they go?",
        "translation": "Where did they go?"
      },
      {
        "sentence": "Who told you that?",
        "translation": "Who told you this?"
      }
    ]
  },
  {
    "id": "en_a2_05",
    "language": "en",
    "pattern": "was / were",
    "title": "was / were - verb to be in the past",
    "shortExplanation": "Past-tense forms of 'to be': 'was' for I/he/she/it and singular nouns; 'were' for you/we/they and plural nouns.",
    "longExplanation": "Past tense of the verb to be:\n• was - with I, he, she, it\n• were - with you, we, they\nNegation: wasn't / weren't\nQuestion: Was she...? Were they...?",
    "formation": "I/He/She/It + was (wasn't)  |  You/We/They + were (weren't)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I was very tired last night.",
        "translation": "I was very tired last night."
      },
      {
        "sentence": "They were at home all day.",
        "translation": "They were at home all day."
      },
      {
        "sentence": "Was it expensive?",
        "translation": "Was it expensive?"
      }
    ]
  },
  {
    "id": "en_a2_06",
    "language": "en",
    "pattern": "will",
    "title": "will - predictions and spontaneous decisions",
    "shortExplanation": "Modal verb for spontaneous decisions, promises, offers, and opinion-based predictions about the future.",
    "longExplanation": "will is used for:\n1. Spontaneous decisions (made at the time of speech): I'll help you with that.\n2. Predictions without a specific plan: I think it will rain.\n3. Promises: I won't tell anyone.\n4. Requests: Will you open the window?\nAbbreviation: 'll. Negation: won't (= will not).",
    "formation": "Subject + will ('ll) / won't + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "The phone is ringing. — I'll get it!",
        "translation": "The phone is ringing. - I will answer!"
      },
      {
        "sentence": "It will be cold tomorrow.",
        "translation": "It will be cold tomorrow."
      }
    ]
  },
  {
    "id": "en_a2_07",
    "language": "en",
    "pattern": "going to",
    "title": "be going to — plans and evidence-based predictions",
    "shortExplanation": "Expresses prior plans, intentions, and predictions supported by clear present evidence.",
    "longExplanation": "going to is used for:\n1. Pre-made decisions and intentions: I'm going to start a diet next week.\n2. Predictions with visible signs: Look at those clouds - it's going to rain!\nForm: am/is/are + going to + infinitive",
    "formation": "Subject + am / is / are + going to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I'm going to study medicine.",
        "translation": "I'm going to study medicine."
      },
      {
        "sentence": "She's going to have a baby.",
        "translation": "She's expecting a baby."
      }
    ]
  },
  {
    "id": "en_a2_08",
    "language": "en",
    "pattern": "Present Continuous",
    "title": "Present Continuous: am/is/are + V-ing",
    "shortExplanation": "Describes actions happening right now or temporary situations currently in progress.",
    "longExplanation": "Present Continuous is an action taking place right now or temporarily during this period.\nForm: am/is/are + verb + -ing\nRules for writing -ing:\n• Most: just + ing → working, playing\n• Ends with -e: remove -e + ing → making, coming\n• Short stressed syllable: double the last consonant → running, sitting",
    "formation": "Subject + am / is / are + V-ing",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I am studying English right now.",
        "translation": "I'm studying English now."
      },
      {
        "sentence": "She's working from home this month.",
        "translation": "She is working from home this month."
      }
    ]
  },
  {
    "id": "en_a2_09",
    "language": "en",
    "pattern": "Present Continuous for planned future",
    "title": "Present Continuous for planned future",
    "shortExplanation": "Uses Present Continuous with a future time expression for fixed personal arrangements and appointments.",
    "longExplanation": "Present Continuous is used for specific agreements in the future - when the time and place have already been determined.\nDifference:\n• I'm meeting Alice tomorrow - the meeting has been agreed (a specific plan)\n• I'll meet Alice tomorrow - intention or proposal",
    "formation": "Subject + am / is / are + V-ing + Future Time Expression",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I'm having dinner with Alex tonight.",
        "translation": "I'm having dinner with Alex tonight."
      },
      {
        "sentence": "They're getting married in June.",
        "translation": "They are getting married in June."
      }
    ]
  },
  {
    "id": "en_a2_10",
    "language": "en",
    "pattern": "Present Simple vs Present Continuous",
    "title": "Present Simple vs Present Continuous - difference",
    "shortExplanation": "Contrasts Present Simple (habits, facts, schedules) with Present Continuous (actions happening now or temporarily).",
    "longExplanation": "Present Simple: habits, facts, schedules, general truths.\nPresent Continuous: something that is happening right now or temporarily.\nCompare:\n• She speaks French. - knows the language (always)\n• She is speaking French. - speaks right now",
    "formation": "Present Simple (habit/fact) vs. am/is/are + V-ing (in progress now)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Water boils at 100°C.",
        "translation": "Water boils at 100°C."
      },
      {
        "sentence": "I'm reading a great book this week.",
        "translation": "I'm reading a great book this week."
      }
    ]
  },
  {
    "id": "en_a2_11",
    "language": "en",
    "pattern": "should / shouldn't",
    "title": "should / shouldn't - advice and recommendation",
    "shortExplanation": "Modal verb for giving advice, recommendations, or expressing what is sensible or right.",
    "longExplanation": "should expresses mild advice or personal opinion. Weaker than must.\nAfter should - infinitive without to.\nAlso used for criticism or regret: You should have called (should have called).",
    "formation": "Subject + should / shouldn't + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "You should exercise more.",
        "translation": "You should exercise more."
      },
      {
        "sentence": "She shouldn't work so hard.",
        "translation": "She shouldn't work so hard."
      }
    ]
  },
  {
    "id": "en_a2_12",
    "language": "en",
    "pattern": "must / mustn't",
    "title": "must / mustn't - obligation and strict prohibition",
    "shortExplanation": "Expresses strong obligation or necessity ('must') and strict prohibition ('mustn't' = not allowed).",
    "longExplanation": "must - a strong obligation (often internal) or a categorical requirement.\nmustn't - a strict prohibition (absolutely impossible!).\n• mustn't = prohibited\n• don't have to = not required, but possible",
    "formation": "Subject + must / mustn't + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "You must show your passport.",
        "translation": "You must present your passport."
      },
      {
        "sentence": "You mustn't smoke here.",
        "translation": "You can't smoke here."
      }
    ]
  },
  {
    "id": "en_a2_13",
    "language": "en",
    "pattern": "have to",
    "title": "have to — obligation and lack of necessity",
    "shortExplanation": "Expresses external obligation or necessity ('have to'), and lack of necessity in the negative ('don't have to').",
    "longExplanation": "have to - a necessity due to external rules, circumstances or other people's requirements.\nDifference from must:\n• must - internal necessity: I must call her (I myself consider it necessary)\n• have to - external: I have to wear a uniform (rule)\ndon't have to=optional (not necessary, but allowed).",
    "formation": "Subject + have / has / had to + Base Verb  |  don't / doesn't have to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I have to finish this report by Friday.",
        "translation": "I have to submit my report by Friday."
      },
      {
        "sentence": "You don't have to come if you don't want to.",
        "translation": "You don't have to come."
      }
    ]
  },
  {
    "id": "en_a2_14",
    "language": "en",
    "pattern": "could",
    "title": "could — past ability, polite requests, and possibility",
    "shortExplanation": "Expresses past general ability, polite requests, or tentative possibilities.",
    "longExplanation": "could is the past tense of can. Two main meanings:\n1. Skill in the past: I could read at 4 years old.\n2. Polite requests (more polite than can): Could you pass the salt, please?\nAlso for present possibility: It could be true.",
    "formation": "Subject + could / couldn't + Base Verb  |  Could + Subject + Base Verb?",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "She could play the violin as a child.",
        "translation": "She knew how to play the violin as a child."
      },
      {
        "sentence": "Could you speak more slowly, please?",
        "translation": "Could you speak more slowly?"
      }
    ]
  },
  {
    "id": "en_a2_15",
    "language": "en",
    "pattern": "Comparative degree of adjectives",
    "title": "Comparative adjectives",
    "shortExplanation": "Compares two items using -er for short adjectives, 'more + adjective' for longer ones, and irregular forms (better, worse).",
    "longExplanation": "Monosyllabic and disyllabic in -y: + er (fast→faster, happy→happier).\nPolysyllabic: more + adjective.\nWriting rules: -e → + r (nice→nicer); short stressed syllable: double (big→bigger); -y → ier (heavy→heavier).\nIrregular: good→better, bad→worse, far→further/farther, much/many→more\nAfter the comparative - than: She is taller than her sister.",
    "formation": "A + Verb + Adj-er / more + Adj + than + B",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "This film is more interesting than that one.",
        "translation": "This movie is more interesting than that."
      },
      {
        "sentence": "Today is worse than yesterday.",
        "translation": "Today is worse than yesterday."
      }
    ]
  },
  {
    "id": "en_a2_16",
    "language": "en",
    "pattern": "Superlative adjectives",
    "title": "Superlative adjectives",
    "shortExplanation": "Identifies the highest degree within a group using 'the + Adj-est' or 'the most + Adj' (plus irregulars: the best, the worst).",
    "longExplanation": "Monosyllabic: the + -est. Polysyllabic: the most.\nThe writing rules are the same as for the comparative degree.\nIrregular: good→the best, bad→the worst, far→the furthest, much/many→the most",
    "formation": "the + Adj-est / the most + Adj (+ in / of + Group)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "This is the most expensive restaurant in the city.",
        "translation": "This is the most expensive restaurant in the city."
      },
      {
        "sentence": "He is the best player on the team.",
        "translation": "He is the best player on the team."
      }
    ]
  },
  {
    "id": "en_a2_17",
    "language": "en",
    "pattern": "some / any",
    "title": "some / any — unspecified quantities",
    "shortExplanation": "Quantifiers for unspecified amounts: 'some' mainly in affirmatives and polite offers; 'any' mainly in negatives and questions.",
    "longExplanation": "some - in affirmative sentences and in offers/requests.\nany - in questions and negations.\nException: some in questions when we expect an affirmative answer or offer something: Would you like some tea? Can I have some water?",
    "formation": "some / any + Plural Countable or Uncountable Noun",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I bought some bread and some milk.",
        "translation": "I bought bread and milk."
      },
      {
        "sentence": "Is there any milk in the fridge?",
        "translation": "Is there milk in the refrigerator?"
      },
      {
        "sentence": "I don't have any cash on me.",
        "translation": "I don't have cash with me."
      }
    ]
  },
  {
    "id": "en_a2_18",
    "language": "en",
    "pattern": "much / many / a lot of / a few / a little",
    "title": "much / many / a lot of / a few / a little",
    "shortExplanation": "Quantifiers chosen by countability: much/a little (uncountable), many/a few (countable), a lot of (both).",
    "longExplanation": "much - with uncountables (much water, much time, much money).\nmany - with countables (many people, many books, many times).\na lot of / lots of - with both, conversational style.\na few - a little (countable, neutral/positive).\nfew - few, almost none (countable, negative).\na little - a little (uncountable, neutral).\nlittle - little, almost none (uncountable, negative).",
    "formation": "much / a little + Uncountable  |  many / a few + Countable  |  a lot of + Both",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I don't have much time.",
        "translation": "I don't have much time."
      },
      {
        "sentence": "She has a few friends in London.",
        "translation": "She has several friends in London."
      },
      {
        "sentence": "There is a little sugar left.",
        "translation": "There is some sugar left."
      }
    ]
  },
  {
    "id": "en_a2_19",
    "language": "en",
    "pattern": "Countable and uncountable nouns",
    "title": "Countable and uncountable nouns",
    "shortExplanation": "Distinguishes countable nouns (take a/an and plural -s) from uncountable nouns (water, advice, information — singular verb, no a/an).",
    "longExplanation": "Countable nouns can be counted individually and have singular and plural forms (a book, two books).\nUncountable nouns cannot be counted directly—they have no plural form and do not take 'a/an' (water, information, advice, furniture, luggage).\nUse containers or units to count them: a piece of advice, two glasses of water.",
    "formation": "Countable: a/two + Noun(-s)  |  Uncountable: some/much + Singular Noun",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Can I have some information, please?",
        "translation": "May I know something?"
      },
      {
        "sentence": "She gave me very useful advice.",
        "translation": "She gave me very useful advice."
      }
    ]
  },
  {
    "id": "en_a2_20",
    "language": "en",
    "pattern": "Prepositions in / on / at for time",
    "title": "Prepositions in / on / at for time",
    "shortExplanation": "Time prepositions: 'at' for clock times/night, 'on' for days and dates, 'in' for months, years, seasons, and parts of the day.",
    "longExplanation": "at → exact time: at 6 o'clock, at noon, at midnight, at night, at the weekend (BrE)\non → days and dates: on Monday, on 5 March, on my birthday, on New Year's Day\nin → periods: in July, in 2023, in the morning/afternoon/evening, in summer, in the 21st century\nWithout preposition: this/last/next + time: this morning, last week, next year",
    "formation": "at + Time  |  on + Day/Date  |  in + Month/Year/Season",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "The meeting is at half past three.",
        "translation": "Meeting at half past four."
      },
      {
        "sentence": "She was born on the 12th of April.",
        "translation": "She was born on April 12."
      },
      {
        "sentence": "I started this job in October.",
        "translation": "I started this work in October."
      }
    ]
  },
  {
    "id": "en_a2_21",
    "language": "en",
    "pattern": "for / since / ago",
    "title": "for / since / ago — duration, starting point, and past distance",
    "shortExplanation": "Time markers: 'for' + duration, 'since' + starting point, 'ago' + time elapsed before now (used with Past Simple).",
    "longExplanation": "for - duration (how long): for two hours, for a week, for years. Used with different tenses.\nsince - initial moment (since): since Monday, since 2019, since I was a child. Used with the Present Perfect.\nago - time ago from now: three days ago, a month ago. Only with Past Simple.",
    "formation": "for + Period  |  since + Starting Point  |  Period + ago",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I've been here for six months.",
        "translation": "I've been here for six months now."
      },
      {
        "sentence": "She's worked here since 2020.",
        "translation": "She has been working here since 2020."
      },
      {
        "sentence": "I saw him two days ago.",
        "translation": "I saw him two days ago."
      }
    ]
  },
  {
    "id": "en_a2_22",
    "language": "en",
    "pattern": "Tail questions",
    "title": "Tag questions: ...isn't it? / ...don't you? / ...haven't they?",
    "shortExplanation": "Short auxiliary question tags added to the end of a statement to confirm information or invite agreement.",
    "longExplanation": "Tag questions confirm information or invite agreement.\nRule: an affirmative statement takes a negative tag, and a negative statement takes an affirmative tag.\nThe auxiliary in the tag matches the tense and subject of the main clause (e.g., You like jazz, don't you? / It's cold, isn't it?).\nFalling intonation expects agreement; rising intonation asks a real question.",
    "formation": "Positive Statement, + Negative Auxiliary + Pronoun?  |  Negative Statement, + Positive Auxiliary + Pronoun?",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "It's a nice day, isn't it?",
        "translation": "Nice day, right?"
      },
      {
        "sentence": "You don't like horror films, do you?",
        "translation": "You don't like horror films, do you?"
      },
      {
        "sentence": "She can swim, can't she?",
        "translation": "She can swim, can't she?"
      }
    ]
  },
  {
    "id": "en_a2_23",
    "language": "en",
    "pattern": "have got",
    "title": "have got — possession (mainly British English)",
    "shortExplanation": "Conversational (especially British English) equivalent of 'have' for possession, relationships, and features.",
    "longExplanation": "have got is a colloquial British form of possession. Value = have.\n• Affirmation: I have got / I've got a laptop.\n• Denial: I haven't got / I don't have\n• Question: Have you got...? / Do you have...?",
    "formation": "Subject + have / has ('ve / 's) + got + Noun",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I've got two brothers.",
        "translation": "I have two brothers."
      },
      {
        "sentence": "Have you got the time?",
        "translation": "Don't you know what time it is?"
      },
      {
        "sentence": "She hasn't got any cash.",
        "translation": "She doesn't have cash."
      }
    ]
  },
  {
    "id": "en_a2_24",
    "language": "en",
    "pattern": "Adverbs of manner",
    "title": "Adverbs of manner: quickly, carefully, well, hard, fast",
    "shortExplanation": "Describes how an action is performed; usually formed with Adjective + -ly, plus irregulars (well, fast, hard).",
    "longExplanation": "Most adverbs are formed from adjectives + -ly: quick → quickly, careful → carefully, slow → slowly.\nSpecial cases:\n• good → well (not goodly)\n• fast → fast (not fastly)\n• hard → hard (not hardly - this is another word: “barely”)\n• late → late (not lately - this is “lately”)\nPlace: usually after the verb/object: She speaks English well.",
    "formation": "Subject + Verb (+ Object) + Adverb (-ly / well / fast / hard)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "He explained it clearly.",
        "translation": "He explained it clearly."
      },
      {
        "sentence": "She ran fast.",
        "translation": "She ran fast."
      },
      {
        "sentence": "They worked hard all day.",
        "translation": "They worked hard all day."
      }
    ]
  },
  {
    "id": "en_a2_25",
    "language": "en",
    "pattern": "Adverbs of frequency and their place in a sentence",
    "title": "Adverbs of frequency and their place in a sentence",
    "shortExplanation": "Adverbs showing how often something occurs (always, usually, often, sometimes, rarely, never): placed before main verbs and after 'to be'.",
    "longExplanation": "Adverbs of frequency: always, usually, often, sometimes, occasionally, rarely, rarely, never.\nPlace in a sentence:\n• Before the main verb: She always drinks tea.\n• After the verb to be: He is always late.\n• After the auxiliary verb: She has never been to Italy.\nAlso: every day/week, once a week, twice a month - at the end of the sentence.",
    "formation": "Subject + Frequency Adverb + Main Verb  |  Subject + be + Frequency Adverb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I usually wake up at 7.",
        "translation": "I usually wake up at 7."
      },
      {
        "sentence": "She is never late for work.",
        "translation": "She is never late for work."
      },
      {
        "sentence": "They meet once a week.",
        "translation": "They meet once a week."
      }
    ]
  },
  {
    "id": "en_a2_26",
    "language": "en",
    "pattern": "Order of adjectives before nouns",
    "title": "Order of adjectives before nouns",
    "shortExplanation": "Standard sequence when stacking multiple adjectives before a noun: Opinion → Size → Age → Shape → Color → Origin → Material.",
    "longExplanation": "When several adjectives appear before a noun, a strict order is observed: Opinion → Size → Age → Shape → Color → Origin → Material → Purpose\n(Opinion → Size → Age → Shape → Color → Origin → Material → Purpose)\nExample: a small beautiful old square brown French wooden writing desk",
    "formation": "Opinion + Size + Age + Shape + Color + Origin + Material + Noun",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "a lovely little old cottage",
        "translation": "lovely little old cottage"
      },
      {
        "sentence": "a big red Italian sports car",
        "translation": "big red italian sports car"
      }
    ]
  },
  {
    "id": "en_b1_01",
    "language": "en",
    "pattern": "Present Perfect",
    "title": "Present Perfect - form and meaning",
    "shortExplanation": "Connects past actions to the present: life experiences, recent news, or past events with present results.",
    "longExplanation": "Present Perfect = have/has + V3 (third form of the verb).\nThree main meanings:\n1. Life Experience (no time specified): I have visited Tokyo.\n2. Result in the present: I have lost my keys. (there are no keys now)\n3. Unfinished action, ongoing now: She has lived here for 5 years.\nV3 regular verbs = Past Simple (worked, played). Incorrect ones need to be known separately.",
    "formation": "Subject + have / has ('ve / 's) + Past Participle (V3)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Have you ever eaten sushi?",
        "translation": "Have you ever eaten sushi?"
      },
      {
        "sentence": "I've just finished my homework.",
        "translation": "I just finished my homework."
      },
      {
        "sentence": "She hasn't called yet.",
        "translation": "She hasn't called yet."
      }
    ]
  },
  {
    "id": "en_b1_02",
    "language": "en",
    "pattern": "ever / never / already / yet / just",
    "title": "ever / never / already / yet / just - Present Perfect markers",
    "shortExplanation": "Core Present Perfect time adverbs marking life experience (ever/never), earlier-than-expected completion (already), recency (just), or expectation (yet).",
    "longExplanation": "ever - someday (in questions about experience). Location: in front of V3.\nnever - never (negative value). Location: in front of V3.\nalready - already (earlier than expected). Place: before V3 or at the end.\nyet - already/yet. In questions (Have you finished yet?) and negations (I haven't finished yet). Place: end of sentence.\njust - just now. Location: in front of V3.",
    "formation": "have/has + ever / never / already / just + V3  |  haven't/hasn't + V3 + ... + yet",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Have you ever been to Scotland?",
        "translation": "Have you been to Scotland?"
      },
      {
        "sentence": "I've never eaten snails.",
        "translation": "I've never eaten snails."
      },
      {
        "sentence": "I've already seen that film.",
        "translation": "I've already seen this film."
      }
    ]
  },
  {
    "id": "en_b1_03",
    "language": "en",
    "pattern": "Present Perfect vs Past Simple",
    "title": "Present Perfect vs Past Simple - the key difference",
    "shortExplanation": "Contrasts Present Perfect (unspecified time / present relevance) with Past Simple (finished past time like yesterday or in 2019).",
    "longExplanation": "This is one of the most important differences in English grammar.\nPresent Perfect - connection with the present, time is NOT indicated:\nI've lost my wallet. (no wallet now - this is important)\nPast Simple - completed past, time is indicated or implied:\nI lost my wallet yesterday. (yesterday is a specific time)",
    "formation": "Present Perfect (experience / open time) vs. Past Simple (specific finished time)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I've met the new director.",
        "translation": "I met the new director."
      },
      {
        "sentence": "I met him last Tuesday.",
        "translation": "I met him last Tuesday."
      }
    ]
  },
  {
    "id": "en_b1_04",
    "language": "en",
    "pattern": "Present Perfect with for and since",
    "title": "Present Perfect with for and since",
    "shortExplanation": "Describes states or situations that began in the past and still continue now using 'for' (duration) or 'since' (start point).",
    "longExplanation": "for - duration: for two days, for a year, for a long time, for ages\nsince - starting point: since Monday, since I was a child, since 2015\nThe question “How long?” — How long + Present Perfect: How long have you known her?",
    "formation": "Subject + have / has + V3 + ... + for + Duration / since + Point in Time",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She's worked here for ten years.",
        "translation": "She's been working here for ten years."
      },
      {
        "sentence": "I've known him since university.",
        "translation": "I've known him since university."
      }
    ]
  },
  {
    "id": "en_b1_05",
    "language": "en",
    "pattern": "Present Perfect Continuous",
    "title": "Present Perfect Continuous: have been + V-ing",
    "shortExplanation": "Emphasizes the ongoing duration or visible recent effort of an activity that started in the past and continues into the present.",
    "longExplanation": "Present Perfect Continuous = have/has been + V-ing\nEmphasis on duration or incompleteness of action. Answers the question “How long?”\nOften explains the visible result in the present: You look tired - have you been running?\nDifference with Present Perfect Simple:\n• I've read 50 pages. - result, completeness\n• I've been reading all evening. - emphasis on the process",
    "formation": "Subject + have / has + been + V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I've been learning English for two years.",
        "translation": "I've been learning English for two years now."
      },
      {
        "sentence": "Why are your hands dirty? — I've been fixing the car.",
        "translation": "Why are your hands dirty? — I was repairing the car."
      }
    ]
  },
  {
    "id": "en_b1_06",
    "language": "en",
    "pattern": "Past Continuous",
    "title": "Past Continuous: was/were + V-ing",
    "shortExplanation": "Describes an action that was in progress at a specific moment in the past or formed the background to another event.",
    "longExplanation": "Past Continuous = was/were + V-ing\nValues:\n1. Action in process at a specific moment in the past: At 9pm I was having dinner.\n2. Background activity interrupted by another: I was walking when it started to rain.\n3. Parallel actions: While she was cooking, he was watching TV.",
    "formation": "Subject + was / were + V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "It was raining when I left home.",
        "translation": "It was raining when I left the house."
      },
      {
        "sentence": "What were you doing at 7 yesterday?",
        "translation": "What were you doing yesterday at 7?"
      }
    ]
  },
  {
    "id": "en_b1_07",
    "language": "en",
    "pattern": "Past Simple vs Past Continuous",
    "title": "Past Simple vs Past Continuous - background and event",
    "shortExplanation": "Pairs Past Continuous for an ongoing background activity with Past Simple for a shorter interrupting event.",
    "longExplanation": "Typical design: long background action (Past Continuous) + short event (Past Simple).\nUnions:\n• when - used with the Past Simple for the event: She was sleeping when the alarm went off.\n• while/as - used with Past Continuous for background: While I was watching TV, the power went out.",
    "formation": "While + Subject + was/were + V-ing, Subject + Past Simple",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She was having a bath when the phone rang.",
        "translation": "She was taking a bath when the phone rang."
      },
      {
        "sentence": "While he was giving his speech, someone fell asleep.",
        "translation": "While he was making his speech, someone fell asleep."
      }
    ]
  },
  {
    "id": "en_b1_08",
    "language": "en",
    "pattern": "Type 0",
    "title": "Zero Conditional: If + Present Simple, Present Simple",
    "shortExplanation": "Zero Conditional expressing scientific laws, general truths, and automatic cause-and-effect results.",
    "longExplanation": "Type zero - for scientific facts, laws of nature, general truths. Both actions always happen together.\nForm: If + Present Simple, Present Simple\nInstead of if you can use when: When you mix red and blue, you get purple.",
    "formation": "If / When + Present Simple, Present Simple",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "If you heat ice, it melts.",
        "translation": "If you heat ice, it melts."
      },
      {
        "sentence": "If it rains, the streets get wet.",
        "translation": "If it rains, the streets get wet."
      }
    ]
  },
  {
    "id": "en_b1_09",
    "language": "en",
    "pattern": "1st type",
    "title": "First Conditional: If + Present Simple, will + Base Verb",
    "shortExplanation": "First Conditional expressing real, likely future situations and their probable consequences.",
    "longExplanation": "A real, probable situation in the future.\nForm: If + Present Simple, will + infinitive\nInstead of will in the main part you can: can, may, might, should.\nParts can be changed: I'll stay home if it rains. (without comma)",
    "formation": "If + Present Simple, Subject + will / can / may + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "If she studies hard, she'll pass the exam.",
        "translation": "If she studies well, she will pass the exam."
      },
      {
        "sentence": "If you need help, I can come.",
        "translation": "If you need help, I can come."
      }
    ]
  },
  {
    "id": "en_b1_10",
    "language": "en",
    "pattern": "Type 2",
    "title": "Second Conditional: If + Past Simple, would + Base Verb",
    "shortExplanation": "Second Conditional expressing hypothetical, imaginary, or unlikely situations in the present or future.",
    "longExplanation": "An unreal or unlikely situation in the present or future.\nForm: If + Past Simple, would + infinitive",
    "formation": "If + Past Simple (or were), Subject + would / could / might + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "If I won the lottery, I would travel the world.",
        "translation": "If I won the lottery, I would travel the world."
      },
      {
        "sentence": "If I were taller, I'd play basketball.",
        "translation": "If I were taller, I would play basketball."
      }
    ]
  },
  {
    "id": "en_b1_11",
    "language": "en",
    "pattern": "Type 1 vs Type 2",
    "title": "First vs. Second Conditional — real vs. hypothetical",
    "shortExplanation": "Contrasts First Conditional (speaker views the condition as realistic) with Second Conditional (speaker views it as hypothetical or unlikely).",
    "longExplanation": "The choice between 1st and 2nd conditional reflects how likely the speaker thinks the situation is.\n• If I see her tomorrow, I'll tell her. (1st — realistic expectation)\n• If I saw her tomorrow, I would tell her. (2nd — unlikely or purely hypothetical)",
    "formation": "1st (real): If + Present, will + V  vs.  2nd (hypothetical): If + Past, would + V",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "If it rains tomorrow, I'll take an umbrella.",
        "translation": "If it rains tomorrow, I will take an umbrella."
      },
      {
        "sentence": "If it rained every day, I'd move to Spain.",
        "translation": "If it rained every day, I would move to Spain."
      }
    ]
  },
  {
    "id": "en_b1_12",
    "language": "en",
    "pattern": "Passive Voice - Present Simple",
    "title": "Passive Voice - Present Simple: is/are + V3",
    "shortExplanation": "Present Simple Passive focusing on the recipient of a routine or general action rather than the agent.",
    "longExplanation": "Passive voice is used when:\n• The action itself is important, not the person who performs it\n• Performer unknown or obvious\nForm Present Simple Passive: am/is/are + V3\nThe performer (if needed) is added with by: The window was broken by the ball.",
    "formation": "Subject + am / is / are + Past Participle (V3) (+ by + Agent)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "English is spoken in many countries.",
        "translation": "English is spoken in many countries."
      },
      {
        "sentence": "The letter is written in French.",
        "translation": "The letter is written in French."
      }
    ]
  },
  {
    "id": "en_b1_13",
    "language": "en",
    "pattern": "Passive Voice - Past Simple",
    "title": "Passive Voice - Past Simple: was/were + V3",
    "shortExplanation": "Past Simple Passive describing a completed past action when the receiver matters more than who performed it.",
    "longExplanation": "Past Simple Passive: Subject + was / were + Past Participle (V3).\n• was — with singular subjects (I, he, she, it, singular nouns)\n• were — with plural subjects (you, we, they, plural nouns)\nActive → Passive: Someone stole my car. → My car was stolen.",
    "formation": "Subject + was / were + Past Participle (V3) (+ by + Agent)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "The Eiffel Tower was built in 1889.",
        "translation": "The Eiffel Tower was built in 1889."
      },
      {
        "sentence": "Three people were injured in the accident.",
        "translation": "Three people were injured in the accident."
      }
    ]
  },
  {
    "id": "en_b1_14",
    "language": "en",
    "pattern": "Passive Voice - Present Perfect",
    "title": "Passive Voice - Present Perfect: has/have been + V3",
    "shortExplanation": "Present Perfect Passive describing a past action whose passive result still matters in the present.",
    "longExplanation": "Present Perfect Passive: has/have been + V3\nUsed when the result in the present is important, and not when exactly it happened.",
    "formation": "Subject + have / has + been + Past Participle (V3)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "The project has been completed.",
        "translation": "The project is completed."
      },
      {
        "sentence": "All the guests have been informed.",
        "translation": "All guests have been notified."
      }
    ]
  },
  {
    "id": "en_b1_15",
    "language": "en",
    "pattern": "Reported Speech",
    "title": "Reported Speech — tense backshift",
    "shortExplanation": "Reports what someone said by shifting tenses back one step when the reporting verb is in the past.",
    "longExplanation": "When translated into indirect speech, the tenses are “shifted” back:\n• Present Simple → Past Simple: \"I work\" → he said he worked\n• Past Simple → Past Perfect: \"I went\" → she said she had gone\n• Present Perfect → Past Perfect: \"I've seen\" → he said he had seen\n• will → would; can → could; is → was; am going → was going",
    "formation": "Subject + said / told + Object + (that) + Backshifted Clause",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She said: 'I am leaving.' → She said she was leaving.",
        "translation": "She said she was leaving."
      },
      {
        "sentence": "He told me: 'I can't come.' → He told me he couldn't come.",
        "translation": "He said he couldn't come."
      }
    ]
  },
  {
    "id": "en_b1_16",
    "language": "en",
    "pattern": "Reported questions",
    "title": "Reported questions - indirect questions",
    "shortExplanation": "Reports questions using statement word order (subject before verb) without auxiliary do/does/did.",
    "longExplanation": "In indirect questions:\n1. No inversion (word order as in the statement)\n2. No auxiliary do/did\n3. General questions (Yes/No) → if/whether + subject + verb",
    "formation": "Subject + asked (+ Object) + if / whether / Wh-word + Subject + Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "\"Where do you work?\" → She asked where I worked.",
        "translation": "She asked where I worked."
      },
      {
        "sentence": "\"Are you married?\" → He wanted to know if I was married.",
        "translation": "He wanted to know if I was married."
      }
    ]
  },
  {
    "id": "en_b1_17",
    "language": "en",
    "pattern": "say vs tell in indirect speech",
    "title": "say vs. tell in reported speech",
    "shortExplanation": "Distinguishes 'say' (no direct listener required) from 'tell' (always requires a listener object immediately after it).",
    "longExplanation": "'say' does not take a direct person object: She said (that) she was tired. (Use 'to' if naming the listener: She said to me...)\n'tell' ALWAYS requires a person object right after it: She told me (that) she was tired.\n✗ He told that he was late.   ✓ He said that he was late. / He told me that he was late.",
    "formation": "say + (that) + Clause  |  tell + Person + (that) + Clause",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She said she needed help.",
        "translation": "She said she needed help."
      },
      {
        "sentence": "He told us the meeting was cancelled.",
        "translation": "He informed us that the meeting was cancelled."
      }
    ]
  },
  {
    "id": "en_b1_18",
    "language": "en",
    "pattern": "Verbs + gerund (V-ing)",
    "title": "Verbs + gerund (V-ing)",
    "shortExplanation": "Verbs like enjoy, finish, avoid, mind, suggest, and keep that must be followed by a gerund (V-ing).",
    "longExplanation": "These verbs require a gerund (V-ing) after them:\nenjoy, finish, avoid, mind, suggest, keep, consider, deny, imagine, miss, practice, risk, admit, delay, dislike, fancy, give up, involve, put off, recommend, resist\nMemorization trick: if you can replace it with “process”, it’s most likely a gerund.",
    "formation": "Subject + enjoy / finish / avoid / mind / suggest + V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I enjoy swimming in the sea.",
        "translation": "I like to swim in the sea."
      },
      {
        "sentence": "She's considering moving abroad.",
        "translation": "She is thinking about moving abroad."
      },
      {
        "sentence": "He avoided making eye contact.",
        "translation": "He avoided eye contact."
      }
    ]
  },
  {
    "id": "en_b1_19",
    "language": "en",
    "pattern": "Verbs + infinitive (to + V)",
    "title": "Verbs + infinitive (to + V)",
    "shortExplanation": "Verbs like want, decide, hope, plan, promise, and manage that are followed by 'to + Base Verb'.",
    "longExplanation": "These verbs require an infinitive with to:\nwant, decide, hope, plan, manage, agree, promise, refuse, fail, expect, offer, learn, need, afford, arrange, attempt, choose, claim, demand, deserve, help, pretend, tend, threaten",
    "formation": "Subject + decide / hope / plan / manage / promise + to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She decided to quit her job.",
        "translation": "She decided to quit."
      },
      {
        "sentence": "I hope to see you soon.",
        "translation": "Hope to see you soon."
      },
      {
        "sentence": "He failed to answer.",
        "translation": "He couldn't answer."
      }
    ]
  },
  {
    "id": "en_b1_20",
    "language": "en",
    "pattern": "Verbs with both (like, love, hate, start, begin)",
    "title": "Verbs with both (like, love, hate, start, begin)",
    "shortExplanation": "Verbs such as like, love, hate, start, begin, and continue that accept either V-ing or to-infinitive with little change in meaning.",
    "longExplanation": "After like/love/hate/prefer both options are possible:\n• V-ing - we talk about the action as a whole: I love cooking. (I generally like to cook)\n• to-inf - we are talking about a specific case: I'd like to cook tonight.\nAfter start/begin/continue/cease there is practically no difference.",
    "formation": "Subject + like / love / hate / start / begin + V-ing / to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I love travelling / to travel.",
        "translation": "I like to travel."
      },
      {
        "sentence": "She started working / to work here in May.",
        "translation": "She started working here in May."
      }
    ]
  },
  {
    "id": "en_b1_21",
    "language": "en",
    "pattern": "used to",
    "title": "used to — past habits and states",
    "shortExplanation": "Describes past habits, routines, or states that were true in the past but are no longer true today.",
    "longExplanation": "used to + Base Verb describes a repeated past habit or long-term past state that is no longer true.\n• Affirmative: I used to live in Paris.\n• Negation: I didn't use to like coffee.\n• Question: Did you use to play football?\nDo not confuse with 'be/get used to + V-ing/Noun' (being accustomed to something).",
    "formation": "Subject + used to + Base Verb  |  didn't use to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I used to smoke, but I stopped.",
        "translation": "I used to smoke, but I quit."
      },
      {
        "sentence": "Did you use to play an instrument?",
        "translation": "Have you played an instrument before?"
      }
    ]
  },
  {
    "id": "en_b1_22",
    "language": "en",
    "pattern": "Relative clauses",
    "title": "Relative clauses: who, which, that, where, whose",
    "shortExplanation": "Adds identifying or extra information about a noun using relative pronouns: who (people), which (things), that (both), where (places), whose (possession).",
    "longExplanation": "who - for people: The woman who called is my sister.\nwhich - for objects and animals: The book which I borrowed was great.\nthat - for people and objects (in defining clauses): The car that he bought is new.\nwhere - for places: The café where we met is closed.\nwhose - accessory: The girl whose bag was stolen...\nIn colloquial speech, a pronoun is often omitted if it is an object: The film (that) I saw...",
    "formation": "Noun + who / which / that / where / whose + Clause",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "The man who lives next door is very friendly.",
        "translation": "The man who lives next door is very friendly."
      },
      {
        "sentence": "The hotel where we stayed had a pool.",
        "translation": "The hotel we stayed in had a swimming pool."
      }
    ]
  },
  {
    "id": "en_b1_23",
    "language": "en",
    "pattern": "Conjunctions of contrast",
    "title": "Conjunctions of contrast: although, however, despite, in spite of, whereas",
    "shortExplanation": "Links contrasting ideas: although/even though/though/whereas take a full clause; despite/in spite of take a noun or V-ing.",
    "longExplanation": "although / even though / though + subordinate clause.\ndespite / in spite of + noun / gerund (NOT subordinate clause!).\nhowever + new sentence (after period or semicolon).\nwhereas is a contrast between two facts.",
    "formation": "Although / Even though + Clause  |  Despite / In spite of + Noun / V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Although she was tired, she kept working.",
        "translation": "Although she was tired, she continued to work."
      },
      {
        "sentence": "Despite the rain, he cycled to work.",
        "translation": "Despite the rain, he rode his bike to work."
      },
      {
        "sentence": "It was expensive. However, it was worth it.",
        "translation": "It was expensive. Still, it was worth it."
      }
    ]
  },
  {
    "id": "en_b1_24",
    "language": "en",
    "pattern": "Future Continuous",
    "title": "Future Continuous: will be + V-ing",
    "shortExplanation": "Describes an action that will be in progress at a specific moment in the future.",
    "longExplanation": "Future Continuous = will be + V-ing\nValues:\n1. An action that will be in progress at a specific moment in the future: At this time tomorrow, I'll be lying on the beach.\n2. Planned, expected action in the future (natural course of events): I'll be seeing her tomorrow anyway.\n3. Polite questions about plans (no pressure): Will you be coming to the party?",
    "formation": "Subject + will / won't + be + V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Don't call at 8 — I'll be having dinner.",
        "translation": "Don't call at 8 - I'll have dinner."
      },
      {
        "sentence": "This time next week I'll be sitting on a beach.",
        "translation": "This time next week I'll be sitting on the beach."
      }
    ]
  },
  {
    "id": "en_b1_25",
    "language": "en",
    "pattern": "Future Perfect",
    "title": "Future Perfect: will have + V3",
    "shortExplanation": "Describes an action that will already be completed before a specific future deadline or event.",
    "longExplanation": "Future Perfect = will have + V3\nAn action that will be completed before a certain point in the future.\nOften used with by (the time), before: By the time you arrive, I will have cooked dinner.",
    "formation": "Subject + will / won't + have + Past Participle (V3) (+ by + Future Time)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I'll have finished this book by Sunday.",
        "translation": "I will finish reading this book by Sunday."
      },
      {
        "sentence": "By 2050, scientists will have found a cure.",
        "translation": "By 2050, scientists will find a cure."
      }
    ]
  },
  {
    "id": "en_b1_26",
    "language": "en",
    "pattern": "Subordinate goals",
    "title": "Clauses of purpose: to, in order to, so as to, so that",
    "shortExplanation": "Expresses purpose using 'to / in order to / so as to + Base Verb' or 'so that + Subject + Modal + Verb'.",
    "longExplanation": "Express why someone does something:\n• to / in order to / so as to + Base Verb (same subject; 'in order to' and 'so as to' are slightly more formal).\n• so that + Subject + can/could/will/would + Verb (especially when the subject changes or with modals).",
    "formation": "in order to / so as to / to + Base Verb  |  so that + Subject + can/could/will + Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "She studies hard in order to get a scholarship.",
        "translation": "She studies hard to get a scholarship."
      },
      {
        "sentence": "He left early so that he could catch the last train.",
        "translation": "He left early to catch the last train."
      }
    ]
  },
  {
    "id": "en_b1_27",
    "language": "en",
    "pattern": "Phrasal verbs",
    "title": "Phrasal verbs — core overview",
    "shortExplanation": "Multi-word verbs combining a verb with an adverb or preposition whose combined meaning differs from the base verb alone.",
    "longExplanation": "Phrasal verbs = verb + particle (preposition or adverb). The meaning is often idiomatic.\nThe most frequent:\n• give up = give up, give up\n• find out = find out, find out\n• turn on/off = turn on/off\n• look up = look up (in the dictionary/Internet)\n• look after = take care\n• put off = put off\n• carry on = continue\n• get on/along = to get along (with someone)\n• bring up = to educate; bring up the topic\n• come across = stumble upon",
    "formation": "Verb + Particle (inseparable)  |  Verb + Object + Particle (separable)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I've given up smoking.",
        "translation": "I quit smoking."
      },
      {
        "sentence": "Can you look after my cat while I'm away?",
        "translation": "Can you look after my cat while I'm away?"
      },
      {
        "sentence": "We need to find out what happened.",
        "translation": "We need to find out what happened."
      }
    ]
  },
  {
    "id": "en_b2_01",
    "language": "en",
    "pattern": "Past Perfect Simple",
    "title": "Past Perfect Simple: had + V3",
    "shortExplanation": "Places one past event clearly before another past event ('the past before the past').",
    "longExplanation": "Past Perfect Simple shows that one past action finished before another past moment or action.\nForm: Subject + had + Past Participle (V3) for all subjects.\nExample: By the time she arrived, he had already left.",
    "formation": "Subject + had ('d) / hadn't + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "When I arrived, she had already left.",
        "translation": "When I arrived, she had already left."
      },
      {
        "sentence": "He had never seen snow before that winter.",
        "translation": "He had never seen snow before that winter."
      }
    ]
  },
  {
    "id": "en_b2_02",
    "language": "en",
    "pattern": "Past Perfect Continuous",
    "title": "Past Perfect Continuous: had been + V-ing",
    "shortExplanation": "Highlights how long an activity had already been continuing up to a specific point in the past.",
    "longExplanation": "Past Perfect Continuous = had been + V-ing\nEmphasis on the duration of an action that occurred before another point in the past.\nOften explains a cause or visible result in the past.",
    "formation": "Subject + had ('d) + been + V-ing",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "She was exhausted — she'd been working all night.",
        "translation": "She was exhausted - she had worked all night."
      },
      {
        "sentence": "How long had you been waiting before she arrived?",
        "translation": "How long did you wait before she arrived?"
      }
    ]
  },
  {
    "id": "en_b2_03",
    "language": "en",
    "pattern": "must have + V3",
    "title": "must have + V3 — strong past deduction",
    "shortExplanation": "Expresses a strong logical deduction that something almost certainly happened in the past.",
    "longExplanation": "must have + V3 = I'm sure this happened (the only logical explanation).\nConfidence scale:\n• must have done - almost certainly happened\n• should have done - it was expected to happen\n• may/might have done - it may have happened\n• can't have done - it probably didn't happen",
    "formation": "Subject + must + have + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "You must have been exhausted after that journey.",
        "translation": "You must be very tired after this trip."
      },
      {
        "sentence": "She must have left early — her coat is gone.",
        "translation": "She apparently left early - her coat was missing."
      }
    ]
  },
  {
    "id": "en_b2_04",
    "language": "en",
    "pattern": "can't have + V3",
    "title": "can't have + V3 — past impossibility",
    "shortExplanation": "Expresses strong certainty that something was impossible or could not have happened in the past.",
    "longExplanation": "can't have + V3 = I'm sure this didn't happen (it's impossible).\nThe opposite of must have done.",
    "formation": "Subject + can't / couldn't + have + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "He can't have seen her — she was abroad.",
        "translation": "He couldn't see her - she was abroad."
      },
      {
        "sentence": "That can't have been the right address.",
        "translation": "This could not be the correct address."
      }
    ]
  },
  {
    "id": "en_b2_05",
    "language": "en",
    "pattern": "should have + V3",
    "title": "should have + V3 — past regret and criticism",
    "shortExplanation": "Expresses regret, hindsight, or mild criticism about a past action that was not done (or shouldn't have been done).",
    "longExplanation": "should have + V3 = it would have been right to do it, but I didn’t (regret, reproach).\nshouldn't have + V3 = shouldn't have done.\nThis is a very common construction for expressing regret and criticism.",
    "formation": "Subject + should / shouldn't + have + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I should have brought an umbrella.",
        "translation": "I should have taken an umbrella."
      },
      {
        "sentence": "She shouldn't have told him the secret.",
        "translation": "She shouldn't have told him the secret."
      }
    ]
  },
  {
    "id": "en_b2_06",
    "language": "en",
    "pattern": "might / could have + V3",
    "title": "might / could have + V3 - possibility in the past",
    "shortExplanation": "Speculates that something was possible in the past when the speaker is not certain what actually happened.",
    "longExplanation": "might/could have + V3 = this may have happened (we don't know for sure).\nAlso: could have done = could have done (but didn’t): I could have won if I had tried harder.",
    "formation": "Subject + might / may / could + have + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "She might have forgotten about the meeting.",
        "translation": "Perhaps she forgot about the meeting."
      },
      {
        "sentence": "He could have left through the back door.",
        "translation": "He could have gone out the back door."
      }
    ]
  },
  {
    "id": "en_b2_07",
    "language": "en",
    "pattern": "3rd type of conditional",
    "title": "Third Conditional: If + Past Perfect, would have + V3",
    "shortExplanation": "Third Conditional imagining how a different past condition would have led to a different past outcome.",
    "longExplanation": "An unreal situation in the past - we are talking about something that did not happen.\nForm: If + Past Perfect, would have + V3\nBoth elements are unreal:\n• Condition not met\n• There was no result either",
    "formation": "If + Subject + had + V3, Subject + would / could / might + have + V3",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "If she had taken the medicine, she would have recovered.",
        "translation": "If she took the medicine, she would get better."
      },
      {
        "sentence": "If he hadn't left early, he would have met her.",
        "translation": "If he hadn't left early, he would have met her."
      }
    ]
  },
  {
    "id": "en_b2_08",
    "language": "en",
    "pattern": "Mixed conditionals",
    "title": "Mixed conditionals",
    "shortExplanation": "Combines a past unreal condition with a present result (or a present unreal state with a past result).",
    "longExplanation": "Mixed conditionals connect different time plans:\n1. Past condition → present result:\nIf + Past Perfect, would + infinitive\nIf I had taken that job, I would be in New York now.\n2. Present condition → past result:\nIf + Past Simple, would have + V3\nIf she were more careful, she wouldn't have broken it.",
    "formation": "If + had + V3, Subject + would + Base Verb (now)  |  If + Past Simple, would have + V3",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "If I had studied medicine, I would be a doctor now.",
        "translation": "If I had studied to become a doctor, I would be a doctor now."
      }
    ]
  },
  {
    "id": "en_b2_09",
    "language": "en",
    "pattern": "Future Passive and Passive with modals",
    "title": "Future Passive and Passive with modals",
    "shortExplanation": "Forms passive sentences with 'will' or modal verbs (must, should, can, might) followed by 'be + V3'.",
    "longExplanation": "Modal + Passive: modal + be + V3\n• will be done - will be done\n• must be done - must be done\n• should be done - should be done\n• can be done - can be done",
    "formation": "Subject + will / Modal + be + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The report will be published tomorrow.",
        "translation": "The report will be published tomorrow."
      },
      {
        "sentence": "This mistake must be corrected immediately.",
        "translation": "This error must be corrected immediately."
      }
    ]
  },
  {
    "id": "en_b2_10",
    "language": "en",
    "pattern": "Causative have/get",
    "title": "Causative have/get: have something done",
    "shortExplanation": "Causative structure showing you arrange for someone else to perform a service for you (or experience an unwanted event).",
    "longExplanation": "have/get + object + V3 - you order a service or someone does something for you.\nCompare:\n• I cut my hair. - I cut my hair myself (which is not typical)\n• I had my hair cut. - cut by a hairdresser\nget is a little more conversational, have is a little more formal.",
    "formation": "Subject + have / get + Object + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I need to have my teeth checked.",
        "translation": "I need to have my teeth checked by a doctor."
      },
      {
        "sentence": "She had her house painted last spring.",
        "translation": "Last spring she painted the house (hiring workers)."
      }
    ]
  },
  {
    "id": "en_b2_11",
    "language": "en",
    "pattern": "Passive reporting verbs",
    "title": "Passive reporting verbs: It is said that... / He is believed to...",
    "shortExplanation": "Formal/journalistic passive patterns reporting general beliefs or claims without naming the source.",
    "longExplanation": "Two construction options with the verbs say, think, believe, report, know, expect, consider:\n1. It + passive + that + subordinate clause: It is believed that...\n2. Subject + is + V3 + to-infinitive: She is believed to be...\nUsed in news and official texts.",
    "formation": "It is said / thought / believed that + Clause  |  Subject + is said / known + to + Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "It is reported that three people were injured.",
        "translation": "Three people were reported injured."
      },
      {
        "sentence": "He is thought to have left the country.",
        "translation": "He is believed to have left the country."
      }
    ]
  },
  {
    "id": "en_b2_12",
    "language": "en",
    "pattern": "remember / forget + V-ing vs to-inf",
    "title": "remember / forget + V-ing vs to-inf - difference in meaning",
    "shortExplanation": "Contrasts remember/forget + V-ing (recalling a past memory) vs. + to-infinitive (remembering/forgetting to do a task).",
    "longExplanation": "remember/forget + V-ing - about a past event that we remember/forgot.\nremember/forget + to-inf - about the task: remember to do something in the future.",
    "formation": "remember / forget + V-ing (past memory)  vs.  + to + Base Verb (task/duty)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I remember meeting her at a conference.",
        "translation": "I remember meeting her at a conference."
      },
      {
        "sentence": "Remember to call your mother!",
        "translation": "Don't forget to call your mom!"
      },
      {
        "sentence": "I forgot to buy milk.",
        "translation": "I forgot to buy milk."
      }
    ]
  },
  {
    "id": "en_b2_13",
    "language": "en",
    "pattern": "stop / regret / mean + V-ing vs to-inf",
    "title": "stop / regret / mean + V-ing vs to-inf",
    "shortExplanation": "Explains meaning shifts for stop, regret, and mean depending on whether V-ing or to-infinitive follows.",
    "longExplanation": "stop + V-ing - stop the action.\nstop + to-inf - stop to do something else.\nregret + V-ing - to regret the past.\nregret + to-inf - regret to inform you (formally): I regret to inform you...\nmean + V-ing - mean: This means working harder.\nmean + to-inf - intend: I meant to call you.",
    "formation": "stop / regret / mean + V-ing  vs.  + to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "He stopped smoking last year.",
        "translation": "He quit smoking last year."
      },
      {
        "sentence": "She stopped to look at the view.",
        "translation": "She stopped to admire the view."
      }
    ]
  },
  {
    "id": "en_b2_14",
    "language": "en",
    "pattern": "wish + Past Simple",
    "title": "wish + Past Simple — unreal present desire",
    "shortExplanation": "Expresses a wish that a present reality or ability were different using Past Simple (or 'were').",
    "longExplanation": "wish + Past Simple - about an unrealistic desire in the present.\nThe form is the same as in the 2nd type of conditional. For to be - were (formally), although was is also used.",
    "formation": "Subject + wish + Subject + Past Simple / were / could",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I wish I spoke better English.",
        "translation": "It's a pity that I don't speak English better."
      },
      {
        "sentence": "She wishes she lived in a warmer country.",
        "translation": "She would like to live in a warmer country."
      }
    ]
  },
  {
    "id": "en_b2_15",
    "language": "en",
    "pattern": "wish + Past Perfect",
    "title": "wish + Past Perfect - regret about the past",
    "shortExplanation": "Expresses regret about something that happened or failed to happen in the past.",
    "longExplanation": "wish + Past Perfect - regret about past events that cannot be changed. The form is as in the 3rd type of conditional.",
    "formation": "Subject + wish + Subject + had / hadn't + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I wish I hadn't eaten so much.",
        "translation": "It's a shame I ate so much."
      },
      {
        "sentence": "She wishes she had taken that job offer.",
        "translation": "She wishes she had accepted that job offer."
      }
    ]
  },
  {
    "id": "en_b2_16",
    "language": "en",
    "pattern": "wish + would",
    "title": "wish + would — wanting someone else's behavior to change",
    "shortExplanation": "Expresses annoyance or hope that someone else's habit or an external situation will change.",
    "longExplanation": "wish + would - irritation due to someone else's behavior or a desire to change the situation.",
    "formation": "Subject + wish + Subject + would / wouldn't + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I wish you would listen to me.",
        "translation": "I wish you would listen to me."
      },
      {
        "sentence": "I wish it would stop raining.",
        "translation": "I wish the rain would stop."
      }
    ]
  },
  {
    "id": "en_b2_17",
    "language": "en",
    "pattern": "Defining vs non-defining clauses",
    "title": "Defining vs non-defining clauses",
    "shortExplanation": "Distinguishes essential defining relative clauses (no commas, 'that' allowed) from extra non-defining clauses (commas required, no 'that').",
    "longExplanation": "Defining (defining): without commas - they clarify who/what they are talking about. The pronoun can be replaced with that. It cannot be removed without losing the meaning.\nNon-defining: with commas - add information without changing the meaning. That cannot be used. Can be removed.",
    "formation": "Defining: Noun + who/which/that + Clause  |  Non-defining: Noun, + who/which + Clause,",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The film that I told you about is on tonight.",
        "translation": "The movie I told you about is showing tonight."
      },
      {
        "sentence": "My sister, who lives in Paris, is visiting next week.",
        "translation": "My sister, who lives in Paris, will arrive next week."
      }
    ]
  },
  {
    "id": "en_b2_18",
    "language": "en",
    "pattern": "Prepositions in relative clauses",
    "title": "Prepositions in relative clauses",
    "shortExplanation": "Places prepositions at the end of everyday relative clauses or before 'whom/which' in formal style.",
    "longExplanation": "In colloquial speech, the preposition comes at the end: the house I grew up in.\nIn written/formal speech, the preposition before which/whom: the house in which I grew up.\nAfter the preposition - only which (for things) and whom (for people). Never that!",
    "formation": "Casual: Noun + (who/that) + S + V + Prep  |  Formal: Noun + Prep + whom/which + S + V",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The project I'm working on is fascinating.",
        "translation": "The project I'm working on is very interesting."
      },
      {
        "sentence": "The project on which I am working is fascinating.",
        "translation": "The project on which I am working is very interesting."
      }
    ]
  },
  {
    "id": "en_b2_19",
    "language": "en",
    "pattern": "Consequence conjunctions",
    "title": "Result & consequence connectors: so...that, such...that, therefore",
    "shortExplanation": "Links causes to results using 'so + adj/adv + that', 'such + noun phrase + that', 'therefore', and 'as a result'.",
    "longExplanation": "so + adjective/adverb + that: He spoke so quickly that nobody understood.\nsuch + (a/an) + adjective + noun + that: It was such a long film that I fell asleep.\nConnecting words of result (between sentences): therefore, consequently, as a result, hence, thus.",
    "formation": "so + Adj/Adv + that + Clause  |  such (+ a/an) + Noun + that + Clause",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "It was such a good book that I read it twice.",
        "translation": "The book was so good that I read it twice."
      },
      {
        "sentence": "She missed the deadline; consequently, she lost the contract.",
        "translation": "She missed the deadline; As a result, she lost her contract."
      }
    ]
  },
  {
    "id": "en_b2_20",
    "language": "en",
    "pattern": "be used to / get used to + V-ing",
    "title": "be used to / get used to + Noun / V-ing — familiarity & adapting",
    "shortExplanation": "Describes being already accustomed to something ('be used to') or gradually adapting to it ('get used to'), followed by a noun or V-ing.",
    "longExplanation": "be used to + V-ing / noun = to be used to (already used to).\nget used to + V-ing / noun = get used to (the process of getting used to).\n• I used to live in Paris. - used to live (no longer)\n• I am used to living in big cities. - used to living in big cities",
    "formation": "Subject + be / get + used to + Noun / V-ing",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I'm not used to getting up so early.",
        "translation": "I'm not used to getting up so early."
      },
      {
        "sentence": "It took time, but she got used to the new system.",
        "translation": "It took time, but she got used to the new system."
      }
    ]
  },
  {
    "id": "en_b2_21",
    "language": "en",
    "pattern": "Future in the Past",
    "title": "Future in the Past: would / was going to",
    "shortExplanation": "Expresses an action that was seen as future from a past vantage point using 'would' or 'was/were going to'.",
    "longExplanation": "Future in the Past - constructions that express the future from the point of view of the past. Used in indirect speech and narrative.\n• would + V (from will): She said she would come.\n• was/were going to + V: He was going to call but forgot.\n• was about to + V: She was about to leave when he arrived.",
    "formation": "Past Verb + ... + would + Base Verb  |  was / were going to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "She promised she would be there.",
        "translation": "She promised that she would come."
      },
      {
        "sentence": "He was about to leave when she called.",
        "translation": "He was about to leave when she called."
      }
    ]
  },
  {
    "id": "en_b2_22",
    "language": "en",
    "pattern": "be to",
    "title": "be to + Verb — official schedules, orders, and destiny",
    "shortExplanation": "Formal construction expressing official arrangements, instructions, schedules, or destiny in narratives.",
    "longExplanation": "be to + infinitive - official orders, planned events and fate in the narrative.\n1. Legal Instruction: Passengers are to remain seated.\n2. Official plan: The summit is to take place next month.\n3. Fate in the narrative: They were never to meet again.",
    "formation": "Subject + am / is / are / was / were + to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "You are to submit the report by Friday.",
        "translation": "You must submit your report by Friday."
      },
      {
        "sentence": "She was to become one of the greatest scientists of her time.",
        "translation": "She was destined to become one of the greatest scientists."
      }
    ]
  },
  {
    "id": "en_b2_23",
    "language": "en",
    "pattern": "ought to",
    "title": "ought to - moral duty and logical expectation",
    "shortExplanation": "Semi-modal expressing moral duty, strong advice, or logical expectation (similar to 'should', slightly more formal).",
    "longExplanation": "ought to is a moral obligation or logical expectation. Stronger should.\nAlways with to: ought to go (as opposed to should).\nFor the past: ought to have + V3 - reproach or regret.",
    "formation": "Subject + ought (not) + to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "You ought to apologise for what you said.",
        "translation": "You should apologize for what you said."
      },
      {
        "sentence": "She ought to have told us earlier.",
        "translation": "She should have told us sooner."
      }
    ]
  },
  {
    "id": "en_b2_24",
    "language": "en",
    "pattern": "need",
    "title": "need - modal and regular verb",
    "shortExplanation": "Covers 'need' both as a regular verb (don't need to) and as a modal verb in negatives/questions (needn't + Base Verb).",
    "longExplanation": "need as a modal (formal, in questions/negations) and as a regular verb.\nModal (without -s, without to):\n• You needn't worry. / Need I explain?\nRegular need + to:\n• She doesn't need to come.",
    "formation": "Regular: don't/doesn't need to + V  |  Modal: needn't + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "You needn't fill in both forms.",
        "translation": "You do not need to fill out both forms."
      },
      {
        "sentence": "She doesn't need to attend every meeting.",
        "translation": "She does not have to attend every meeting."
      }
    ]
  },
  {
    "id": "en_b2_25",
    "language": "en",
    "pattern": "dare",
    "title": "dare - courage and challenge",
    "shortExplanation": "Uses 'dare' as a regular verb (dare to + V) or semi-modal (How dare you! / daren't) to express boldness or indignation.",
    "longExplanation": "dare - dare, dare. Modal in rhetorical questions and negations.\nModal: How dare you! / I daren't ask. / Dare I say...\nNormal: She didn't dare to look. / He dared to challenge the boss.",
    "formation": "dare (to) + Base Verb  |  How dare + Subject + Base Verb!",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "How dare you speak to me like that!",
        "translation": "How dare you talk to me like that!"
      },
      {
        "sentence": "She dared to express her opinion openly.",
        "translation": "She dared to openly express her opinion."
      }
    ]
  },
  {
    "id": "en_b2_26",
    "language": "en",
    "pattern": "Reflexive pronouns",
    "title": "Reflexive pronouns: myself, yourself, himself...",
    "shortExplanation": "Pronouns ending in -self/-selves used when the subject and object are the same person, or for emphasis.",
    "longExplanation": "myself, yourself, yourself, yourself, yourself, yourself, yourselves, yourself.\n1. The action is directed towards the subject: He cut himself.\n2. Emphase (by yourself, without help): I did it myself.\nStable: by myself = alone; help yourself = help yourself.",
    "formation": "Subject + Verb + myself / yourself / himself / herself / itself / ourselves / themselves",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "She taught herself to play the guitar.",
        "translation": "She taught herself to play the guitar."
      },
      {
        "sentence": "The machine turns itself off automatically.",
        "translation": "The machine turns off automatically."
      }
    ]
  },
  {
    "id": "en_b2_27",
    "language": "en",
    "pattern": "Collective nouns",
    "title": "Collective nouns: team, family, committee...",
    "shortExplanation": "Group nouns (team, family, staff, committee) that take singular verbs in American English and either singular or plural verbs in British English.",
    "longExplanation": "Collective nouns refer to a group of people or things as a single unit (team, family, committee, staff).\n• British English: often takes a plural verb when focusing on the individual members (The team are playing well).\n• American English: normally takes a singular verb (The team is playing well).",
    "formation": "AmE: Collective Noun + Singular Verb  |  BrE: Collective Noun + Singular / Plural Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The government have announced new measures. (BrE)",
        "translation": "The government announced new measures."
      },
      {
        "sentence": "The audience were on their feet. (BrE)",
        "translation": "The audience jumped to their feet."
      }
    ]
  },
  {
    "id": "en_b2_28",
    "language": "en",
    "pattern": "Fractions and mathematics",
    "title": "Fractions and mathematics",
    "shortExplanation": "Reading and expressing fractions, decimals, and percentages accurately in spoken and written English.",
    "longExplanation": "Fractions:½ = a half; ⅓ = a third; ¼ = a quarter; ¾ = three quarters; ⅔ = two thirds.\nNumerator is quantitative, denominator is ordinal (plural if numerator > 1).\nDecimals: period (not comma): 3.14 = three point one four.\nMathematics: + = plus; - = minus; × = times; ÷ = divided by; = = equals.",
    "formation": "a half, three quarters, 5.7 (five point seven), 25% (twenty-five percent)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Three quarters of students passed the exam.",
        "translation": "Three quarters of the students passed the exam."
      },
      {
        "sentence": "The inflation rate fell to 2.5 percent.",
        "translation": "The inflation rate dropped to 2.5 percent."
      }
    ]
  },
  {
    "id": "en_b2_29",
    "language": "en",
    "pattern": "Degrees of comparison of adverbs",
    "title": "Comparative and superlative adverbs",
    "shortExplanation": "Forms comparative and superlative adverbs using more/most for -ly adverbs, -er/-est for short adverbs, and irregulars (better/best, worse/worst).",
    "longExplanation": "Adverbs form degrees of comparison according to the same rules as adjectives.\n• Monosyllabic: + er/est: fast→faster, hard→harder, early→earlier\n• Most on -ly: more/most: carefully→more carefully→most carefully\n• Incorrect: well→better→best, badly→worse→worst, far→further→furthest, little→less→least, much→more→most",
    "formation": "more / most + Adv-ly  |  Short Adv + -er / -est  |  well → better → best",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "She spoke more confidently than before.",
        "translation": "She spoke more confidently than before."
      },
      {
        "sentence": "He works hardest in the team.",
        "translation": "He works harder than anyone on the team."
      }
    ]
  },
  {
    "id": "en_c1_01",
    "language": "en",
    "pattern": "Inversion with negative adverbs",
    "title": "Inversion with negative adverbs",
    "shortExplanation": "Places a negative or restrictive adverbial (Never, Rarely, Seldom, Not once) first for emphasis, triggering auxiliary-subject inversion.",
    "longExplanation": "For emphasis, the negative adverb/expression is placed at the beginning → auxiliary verb before the subject (word order as in a question).\nWords that trigger inversion: never, rarely, rarely, little, hardly, scarcely, barely, not only, only, no sooner",
    "formation": "Never / Rarely / Seldom / Not once + Auxiliary + Subject + Main Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Never have I seen anything so beautiful.",
        "translation": "I have never seen anything so beautiful."
      },
      {
        "sentence": "Rarely does she make a mistake.",
        "translation": "She rarely makes mistakes."
      },
      {
        "sentence": "Little did I know what was coming.",
        "translation": "I had no idea what was waiting for me."
      }
    ]
  },
  {
    "id": "en_c1_02",
    "language": "en",
    "pattern": "Not only... but also with inversion",
    "title": "Not only... but also with inversion",
    "shortExplanation": "Emphatic correlative structure that inverts the auxiliary and subject when 'Not only' opens the sentence.",
    "longExplanation": "Not only + inversion in the first part, the second part is the usual order.\nUsed for emphasis: expresses that something went further than expected.",
    "formation": "Not only + Auxiliary + Subject + Verb, but + Subject + also + Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Not only is she talented, but she is also very hard-working.",
        "translation": "She is not only talented, but also very hardworking."
      },
      {
        "sentence": "Not only did they arrive late, but they also forgot the documents.",
        "translation": "They were not only late, but also forgot their documents."
      }
    ]
  },
  {
    "id": "en_c1_03",
    "language": "en",
    "pattern": "Hardly / Scarcely / No sooner + inversion",
    "title": "Hardly / Scarcely / No sooner + inversion",
    "shortExplanation": "Literary/formal inversion showing that a second event occurred immediately after the first.",
    "longExplanation": "Immediate sequence constructions:\n• Hardly/Scarcely + had + subject + V3 + when/before + Past Simple\n• No sooner + had + subject + V3 + than + Past Simple",
    "formation": "Hardly / Scarcely + had + S + V3 + when + S + V2  |  No sooner + had + S + V3 + than + S + V2",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Hardly had she arrived when it started to rain.",
        "translation": "She had barely arrived when it started to rain."
      },
      {
        "sentence": "No sooner had I sat down than someone knocked at the door.",
        "translation": "I had just sat down when someone knocked on the door."
      }
    ]
  },
  {
    "id": "en_c1_04",
    "language": "en",
    "pattern": "Inversion in conditionals",
    "title": "Inversion in conditionals: Had / Were / Should",
    "shortExplanation": "Omits 'if' in formal conditionals by fronting Had (3rd), Were (2nd), or Should (1st) before the subject.",
    "longExplanation": "Formal style - excludes if, uses inversion:\n• Had + subject + V3 = If + Past Perfect (3rd type)\n• Were + subject (+ to + infinitive) = If + Past Simple (2nd type)\n• Should + subject + infinitive = If (unlikely, type 1)",
    "formation": "Had / Were / Should + Subject + Verb..., Main Clause",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Had she told me, I would have helped.",
        "translation": "If she had told me, I would have helped."
      },
      {
        "sentence": "Were I in your position, I would accept.",
        "translation": "If I were you, I would agree."
      },
      {
        "sentence": "Should you need assistance, please call us.",
        "translation": "If you need assistance, call us."
      }
    ]
  },
  {
    "id": "en_c1_05",
    "language": "en",
    "pattern": "It-cleft",
    "title": "It-cleft: It was John who called.",
    "shortExplanation": "Highlights a specific element of a sentence by framing it with 'It is/was ... that/who ...'.",
    "longExplanation": "Structure: It + to be + selected element + who/that/which + rest\nShifts the focus of attention to the highlighted element.\n• For people - who; for things/circumstances - that/which.",
    "formation": "It + is / was + Focused Element + who / that + Rest of Clause",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "It was the noise that woke me up.",
        "translation": "It was the noise that woke me up."
      },
      {
        "sentence": "It is hard work that leads to success.",
        "translation": "It is hard work that leads to success."
      }
    ]
  },
  {
    "id": "en_c1_06",
    "language": "en",
    "pattern": "Wh-cleft",
    "title": "Wh-cleft: What surprised me was the price.",
    "shortExplanation": "Fronts a 'What ...' clause to build anticipation and place strong focus on the element after 'be'.",
    "longExplanation": "Structure: What + subordinate clause + to be + highlighted element\nEmphasizes the importance of the element introduced at the end.",
    "formation": "What + Subject + Verb + is / was + Focused Information",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "What I love about London is the diversity.",
        "translation": "What I like most about London is the diversity."
      },
      {
        "sentence": "What he did was completely unexpected.",
        "translation": "What he did was completely unexpected."
      }
    ]
  },
  {
    "id": "en_c1_07",
    "language": "en",
    "pattern": "Formal subjunctive after verbs of demand",
    "title": "Formal subjunctive after verbs of demand",
    "shortExplanation": "Uses the bare base verb (including 'be' and 'not + V') in that-clauses after verbs/adjectives of demand, urgency, or recommendation.",
    "longExplanation": "After suggest, recommend, insist, demand, propose, request, require, ask, advise, order + that - the basic form of the verb for all persons (without -s, without was).\nThe British version often uses should instead of the subjunctive: I suggest that he should leave.\nAmerican - often a pure subjunctive.",
    "formation": "suggest / insist / recommend / vital / essential + (that) + Subject + (not) + Base Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "I recommend that he see a doctor.",
        "translation": "I recommend that he see a doctor."
      },
      {
        "sentence": "It is essential that all students attend the meeting.",
        "translation": "It is essential that all students attend the meeting."
      }
    ]
  },
  {
    "id": "en_c1_08",
    "language": "en",
    "pattern": "It's high time + Past Simple",
    "title": "It's high time + Past Simple",
    "shortExplanation": "Emphasizes that something should already have been done, using Past Simple after 'It's (high/about) time'.",
    "longExplanation": "It's (high/about) time + subject + Past Simple\nMeaning: present/future - we are talking about something that should have been done a long time ago.\nhigh time - even stronger: it’s high time!",
    "formation": "It's (high / about) time + Subject + Past Simple",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "It's time she found a new job.",
        "translation": "It's high time she found a new job."
      },
      {
        "sentence": "It's high time you apologised.",
        "translation": "It's high time to apologize."
      }
    ]
  },
  {
    "id": "en_c1_09",
    "language": "en",
    "pattern": "as if / as though + subjunctive",
    "title": "as if / as though + subjunctive",
    "shortExplanation": "Describes an unreal or exaggerated impression using 'as if / as though' followed by a past/subjunctive verb.",
    "longExplanation": "as if / as though + Past Simple is an unrealistic comparison in the present.\nas if / as though + Past Perfect is an unrealistic comparison about the past.",
    "formation": "Subject + Verb + as if / as though + Subject + Past Simple / were / Past Perfect",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "He spends money as if he were a millionaire.",
        "translation": "He spends money like he's a millionaire."
      },
      {
        "sentence": "She spoke as though she had met him before.",
        "translation": "She spoke as if she had met him before."
      }
    ]
  },
  {
    "id": "en_c1_10",
    "language": "en",
    "pattern": "So / Neither + auxiliary verb + subject",
    "title": "So / Neither + auxiliary verb + subject",
    "shortExplanation": "Concise inverted agreement responses: 'So + Aux + Subject' agrees with positives; 'Neither/Nor + Aux + Subject' agrees with negatives.",
    "longExplanation": "So + auxiliary + subject - agreement with the affirmative.\nNeither/Nor + auxiliary + subject - agreement with the negative.\nThe auxiliary verb must coincide with the tense of the original sentence.",
    "formation": "So + Auxiliary + Subject  |  Neither / Nor + Auxiliary + Subject",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "I love jazz. So does she.",
        "translation": "I love jazz. She too."
      },
      {
        "sentence": "I haven't been to Rome. Neither have I.",
        "translation": "I haven't been to Rome. Me too."
      }
    ]
  },
  {
    "id": "en_c1_11",
    "language": "en",
    "pattern": "I think so / I hope so / I'm afraid so",
    "title": "I think so / I hope so / I'm afraid so",
    "shortExplanation": "Substitutes an entire previous clause with 'so' (or 'not') after opinion and expectation verbs.",
    "longExplanation": "so replaces the subordinate clause after: think, hope, suppose, expect, believe, imagine, be afraid.\nNegative form: not (not so not!).",
    "formation": "I think / hope / suppose / guess / believe / am afraid + so / not",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Will he come? — I think so. / I don't think so.",
        "translation": "Will he come? - I think yes. / Don't think."
      },
      {
        "sentence": "Is it expensive? — I'm afraid so.",
        "translation": "Is it expensive? - I'm afraid so."
      },
      {
        "sentence": "Is it closed? — I hope not.",
        "translation": "Closed? - I hope not."
      }
    ]
  },
  {
    "id": "en_c1_12",
    "language": "en",
    "pattern": "Inclusive vs non-inclusive clauses",
    "title": "Restrictive vs. non-restrictive relative clauses",
    "shortExplanation": "Contrasts restrictive (defining, no commas) and non-restrictive (non-defining, with commas) relative clauses in complex writing.",
    "longExplanation": "Defining: specifies who/what we are talking about - without commas. that is possible. The pronoun can be omitted if it is an object.\nNon-defining: adds information - commas required. Only who/which (not that!). The pronoun cannot be omitted.",
    "formation": "Restrictive: Noun + who/that + Clause  |  Non-restrictive: Noun, + who/which + Clause,",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "The film that won the Oscar was brilliant.",
        "translation": "The film that won the Oscar was great."
      },
      {
        "sentence": "Avatar, which came out in 2009, was a huge hit.",
        "translation": "Avatar, released in 2009, became a big hit."
      }
    ]
  },
  {
    "id": "en_c1_13",
    "language": "en",
    "pattern": "Preposition + which/whom in formal style",
    "title": "Preposition + which/whom in formal style",
    "shortExplanation": "Places a preposition directly before 'which' or 'whom' in formal, legal, or academic prose.",
    "longExplanation": "Formal style: preposition + which/whom before a relative pronoun.\nInformal equivalent: preposition at the end of a sentence.\nwhom is the formal object form of who.",
    "formation": "Noun + Preposition + which / whom + Subject + Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "The report to which I referred is attached.",
        "translation": "The report I mentioned is attached."
      },
      {
        "sentence": "The report which I referred to is attached.",
        "translation": "The report I mentioned is attached."
      },
      {
        "sentence": "The report I referred to is attached.",
        "translation": "The report I mentioned is attached."
      }
    ]
  },
  {
    "id": "en_c1_14",
    "language": "en",
    "pattern": "Nominalization",
    "title": "Nominalization — core word formation",
    "shortExplanation": "Converts verbs or adjectives into abstract nouns (decide → decision, improve → improvement) for concise formal style.",
    "longExplanation": "Nominalization is the conversion of verbs/adjectives into nouns. A sign of academic and business style.\nMain suffixes:\n• -tion/-sion: decide→decision, discuss→discussion\n• -ment: improve→improvement, develop→development\n• -ance/-ence: appear→appearance, differ→difference\n• -ity: complex→complexity, able→ability\n• -ness: happy→happiness, aware→awareness",
    "formation": "Verb / Adjective → Abstract Noun (-tion, -ment, -ity, -ness, -ance)",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "She decided to expand. → Our decision to expand the company...",
        "translation": "Our decision to expand..."
      },
      {
        "sentence": "He discovered that... → His discovery of the error...",
        "translation": "His discovery of the error..."
      }
    ]
  },
  {
    "id": "en_c1_15",
    "language": "en",
    "pattern": "Nominalization in academic text",
    "title": "Nominalization in academic text",
    "shortExplanation": "Compresses whole clauses into dense noun phrases to create objective, compact academic prose.",
    "longExplanation": "Nominalization allows:\n1. Compress information: There was a significant increase in prices.\n2. Add definitions: The rapid increase in house prices...\n3. Create a formal, impersonal tone.",
    "formation": "Clause (prices increased) → Noun Phrase (the increase in prices)",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "There has been a significant improvement in air quality.",
        "translation": "Air quality has improved significantly."
      },
      {
        "sentence": "His refusal to comment surprised everyone.",
        "translation": "His refusal to comment surprised everyone."
      }
    ]
  },
  {
    "id": "en_c1_16",
    "language": "en",
    "pattern": "Present participle",
    "title": "Present participle clauses (V-ing)",
    "shortExplanation": "Uses a V-ing participle clause to concisely express simultaneous actions, cause, or background context.",
    "longExplanation": "The participial phrase with Present Participle (V-ing) replaces the subordinate clause:\n• Simultaneity: Walking home, I noticed something strange. (= While I was walking home)\n• Reason: Knowing the answer, she raised her hand. (= Because she knew)\nError: Walking down the street, the rain started. (the rain did not fall on the street)",
    "formation": "V-ing (+ Object), + Main Clause (same subject)",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Arriving at the airport, he realised he had forgotten his passport.",
        "translation": "Arriving at the airport, he realized that he had forgotten his passport."
      },
      {
        "sentence": "Not knowing what to do, she called her mother.",
        "translation": "Not knowing what to do, she called her mother."
      }
    ]
  },
  {
    "id": "en_c1_17",
    "language": "en",
    "pattern": "Past participial phrase",
    "title": "Past & perfect participle clauses (V3 / Having + V3)",
    "shortExplanation": "Uses V3 (passive) or 'Having + V3' (completed prior action) to condense subordinate clauses smoothly.",
    "longExplanation": "V3 clause (Past Participle) = passive meaning: Built in 1889, the Eiffel Tower...\nHaving + V3 = action completed before the main one:\nHaving read the report, he called a meeting. (= After he had read...)",
    "formation": "V3 (+ Phrase), + Main Clause  |  Having + V3 (+ Object), + Main Clause",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Surprised by the news, she sat down silently.",
        "translation": "Surprised by the news, she sat down silently."
      },
      {
        "sentence": "Having finished the exam, the students left the room.",
        "translation": "Having finished the exam, the students left the classroom."
      }
    ]
  },
  {
    "id": "en_c2_01",
    "language": "en",
    "pattern": "Conditional with unless / provided / as long as / on condition that",
    "title": "Conditional with unless / provided / as long as / on condition that",
    "shortExplanation": "Expresses precise or formal conditions using unless (= if not), provided/providing (that), as long as, and on condition that.",
    "longExplanation": "unless = if not (but cannot be used with negation!): Unless you hurry = If you don't hurry\nprovided/providing (that) = if and only if (strict condition)\nas long as = provided that (assumption)\non condition that = on condition that (formally)\nin case = in case",
    "formation": "unless / provided (that) / as long as / on condition that + Clause",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "I'll lend you money, as long as you pay me back.",
        "translation": "I'll lend you money on the condition that you pay it back."
      },
      {
        "sentence": "You can use my laptop, provided you don't download anything.",
        "translation": "You can use my laptop, as long as you don't download anything."
      }
    ]
  },
  {
    "id": "en_c2_02",
    "language": "en",
    "pattern": "Suppose / supposing / what if",
    "title": "Suppose / supposing / what if",
    "shortExplanation": "Introduces hypothetical thought experiments or imagined scenarios using 'Suppose', 'Supposing', or 'What if'.",
    "longExplanation": "Suppose/Supposing - used as if in hypothetical questions.\nWhat if is an informal analogue.\nWith Past Simple - a situation is unlikely or imaginary.",
    "formation": "Suppose / Supposing / What if + Subject + Present / Past Verb?",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Supposing you had to choose — which would you pick?",
        "translation": "Imagine that you had to choose - what would you choose?"
      },
      {
        "sentence": "What if nobody comes? What should we do?",
        "translation": "What if no one comes? What should we do?"
      }
    ]
  },
  {
    "id": "en_c2_03",
    "language": "en",
    "pattern": "Only + circumstance + inversion",
    "title": "Only + adverbial + inversion",
    "shortExplanation": "Fronts 'Only + time/condition adverbial' for dramatic focus, requiring subject-auxiliary inversion in the main clause.",
    "longExplanation": "Only + when/after/if/then/by/in/on - the entire group is moved to the beginning → inversion.\nThis is one of the most powerful rhetorical devices in writing and public speaking.",
    "formation": "Only when / after / if / then / by + Phrase + Auxiliary + Subject + Verb",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Only when you experience it can you truly understand.",
        "translation": "Only by experiencing it can one truly understand."
      },
      {
        "sentence": "Only after years of practice did she master the skill.",
        "translation": "It was only after years of practice that she mastered the skill."
      }
    ]
  },
  {
    "id": "en_c2_04",
    "language": "en",
    "pattern": "So + adjective/adverb + inversion",
    "title": "So + adjective/adverb + inversion",
    "shortExplanation": "Fronts 'So + Adj/Adv' or 'Such + be + Noun' for rhetorical emphasis, triggering verb-subject inversion.",
    "longExplanation": "Book and oratorical style.\nSo + adj/adv + be/aux + subject\nSuch + was/were + subject",
    "formation": "So + Adj/Adv + be/Aux + Subject + that + Clause  |  Such + be + Noun + that + Clause",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "So rapid was the change that nobody could adapt.",
        "translation": "The changes happened so quickly that no one could adapt."
      },
      {
        "sentence": "Such was her talent that she was offered a scholarship.",
        "translation": "So great was her talent that she was offered a scholarship."
      }
    ]
  },
  {
    "id": "en_c2_05",
    "language": "en",
    "pattern": "Hedging",
    "title": "Hedging: appear to, seem to, tend to, be likely to",
    "shortExplanation": "Softens claims in academic or diplomatic speech using cautious verbs and modals (appear to, seem to, tend to, be likely to).",
    "longExplanation": "Hedging softens absolute statements so arguments sound measured and evidence-based:\n• appear to / seem to — expresses a cautious impression\n• tend to — describes a general tendency rather than a universal rule\n• be likely to / may / might — indicates probability without overclaiming.",
    "formation": "Subject + appear / seem / tend + to + Verb  |  be likely / unlikely to + Verb",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "The results appear to suggest a correlation.",
        "translation": "The results appear to indicate a correlation."
      },
      {
        "sentence": "Companies tend to underestimate implementation costs.",
        "translation": "Companies tend to underestimate implementation costs."
      }
    ]
  },
  {
    "id": "en_c2_06",
    "language": "en",
    "pattern": "Discourse markers in academic text",
    "title": "Discourse markers in academic text",
    "shortExplanation": "Formal linking expressions that signal logical progression, concession, contrast, or framing in essays and talks.",
    "longExplanation": "Markers structure and connect academic text:\n• Addition: Moreover, Furthermore, In addition, Additionally\n• Contrast: However, nevertheless, nevertheless, Conversely, On the other hand\n• Result: Therefore, Consequently, As a result, Hence, Thus\n• Explanation: In other words, That is to say, Namely\n• Concession: Admittedly, While it is true that, Despite this",
    "formation": "Furthermore / Nevertheless / Conversely / In light of / With regard to, + Clause",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "The experiment failed. Nevertheless, the findings were instructive.",
        "translation": "The experiment failed. Still, the results were instructive."
      },
      {
        "sentence": "Furthermore, the data suggests a strong correlation.",
        "translation": "Moreover, the data suggests a strong correlation."
      }
    ]
  },
  {
    "id": "en_c2_07",
    "language": "en",
    "pattern": "Speech registers",
    "title": "Speech registers: formal, neutral, colloquial",
    "shortExplanation": "Adjusts vocabulary, contractions, and syntax across formal, neutral, and colloquial registers to match the audience.",
    "longExplanation": "Register is determined by purpose, audience and context.\nFormal: passive, nominalization, complex conjunctions, full forms, verbs of Latin origin (commence, terminate, assist).\nNeutral: standard grammar, no slang, moderate abbreviations.\nInformal: ellipsis, phrasal verbs (put off = postpone), contractions, colloquial expressions.",
    "formation": "Formal (I would like to enquire) ↔ Neutral (I'd like to ask) ↔ Colloquial (Can I ask)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Formal: I wish to draw your attention to a discrepancy.",
        "translation": ""
      },
      {
        "sentence": "Neutral: I want to point out a mistake.",
        "translation": ""
      },
      {
        "sentence": "Informal: Just wanted to flag something up.",
        "translation": ""
      }
    ]
  },
  {
    "id": "en_c2_08",
    "language": "en",
    "pattern": "Connotations of synonyms",
    "title": "Connotations of synonyms - shades of meaning",
    "shortExplanation": "Chooses between near-synonyms by their emotional tone (positive, neutral, or negative connotation).",
    "longExplanation": "Synonyms differ in connotation (emotional coloring) and register.\nExamples of scales:\n• slim (+) → thin (0) → skinny (-) → scrawny/gaunt (--)\n• determined (+) → firm (0) → stubborn/pig-headed (-)\n• thrifty (+) → economical (0) → stingy/tight-fisted (-)\n• confident (+) → assertive (0) → arrogant (-)",
    "formation": "Positive (slender/slim) ↔ Neutral (thin) ↔ Negative (skinny/gaunt)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "She is slim. (+) / She is thin. (0) / She is skinny. (-)",
        "translation": "Same thing, but different attitude."
      }
    ]
  },
  {
    "id": "en_c2_09",
    "language": "en",
    "pattern": "Rhetorical devices",
    "title": "Rhetorical devices: anaphora, chiasmus, tricolon",
    "shortExplanation": "Classical rhetorical structures—anaphora (repeated openings), chiasmus (mirrored clauses), and tricolon (sets of three)—for persuasive impact.",
    "longExplanation": "Anaphora: repetition of words at the beginning of successive sentences. \"I have a dream... I have a dream...\"\nChiasmus: AB-BA cross structure. \"Ask not what your country can do for you, but what you can do for your country.\"\nTricolon: three parallel elements. \"Veni, vidi, vici.\" / \"Government of the people, by the people, for the people.\"\nThese techniques are used in oratory, essays and journalism.",
    "formation": "Anaphora (X..., X...)  |  Chiasmus (A-B, B-A)  |  Tricolon (A, B, and C)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Friends, Romans, countrymen, lend me your ears.",
        "translation": "Friends, Romans, countrymen, lend me your ears."
      },
      {
        "sentence": "The more you learn, the more you earn.",
        "translation": "The more you learn, the more you earn."
      }
    ]
  },
  {
    "id": "en_c2_10",
    "language": "en",
    "pattern": "Precise collocations in academic text",
    "title": "Precise collocations in academic text",
    "shortExplanation": "Natural verb-noun pairings preferred in academic and professional English (conduct research, draw conclusions, reach a consensus).",
    "longExplanation": "In C2 it is important to use the 'correct' verb with each noun.\nAcademic collocations:\n• conduct/carry out research (not make/do)\n• draw/reach a conclusion\n• raise/address/tackle an issue\n• reach/achieve a consensus\n• make significant progress\n• pose/present a challenge",
    "formation": "Academic Verb + Fixed Noun Collocation (e.g., address an issue, conduct research)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Researchers conducted extensive interviews.",
        "translation": "The researchers conducted extensive interviews."
      },
      {
        "sentence": "The committee failed to reach a consensus.",
        "translation": "The committee was unable to reach consensus."
      }
    ]
  },
  {
    "id": "en_c2_11",
    "language": "en",
    "pattern": "Absolute construction with participle",
    "title": "Absolute construction with participle",
    "shortExplanation": "Detached noun + participle modifier with its own subject that adds vivid background circumstance without a conjunction.",
    "longExplanation": "Absolute construction = noun/pronoun + participle (independent subject).\nUsed in written and formal style - adds a circumstance without a conjunction.\nTypes:\n• Weather permitting = If the weather permits\n• All things considered = If you consider everything\n• Her work finished = When/After her work was finished\n• This done = When/After this was done",
    "formation": "Noun + V-ing / V3 / Adj, + Main Clause (different subject)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "All things considered, it was a successful event.",
        "translation": "All things considered, it was a successful event."
      },
      {
        "sentence": "The deadline having passed, the project was cancelled.",
        "translation": "After the deadline passed, the project was cancelled."
      }
    ]
  },
  {
    "id": "en_c2_12",
    "language": "en",
    "pattern": "Ellipsis and substitution in connected text",
    "title": "Ellipsis and substitution in connected text",
    "shortExplanation": "Avoids awkward repetition by omitting recoverable words (ellipsis) or replacing them with do/so/one (substitution).",
    "longExplanation": "Ellipsis is the omission of already known elements.\nSubstitution - using do/so/one/it instead of repeating.\nEllipse types:\n• A: Are you coming? B: Might (do).\n• She speaks French and he does too / so does he.\n• I wanted to leave, but wasn't allowed to. (leave omitted)\nSubstitution: I thought he'd pass. He did. / The big one? I prefer the small one",
    "formation": "Auxiliary alone (wanted to go, but didn't)  |  so / do / one substitution",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Can you drive? — I used to (drive).",
        "translation": "Can you drive? - I used to be able to."
      },
      {
        "sentence": "She said she'd be here and she was.",
        "translation": "She said she would come, and she came."
      }
    ]
  },
  {
    "id": "en_c2_13",
    "language": "en",
    "pattern": "Infinitive phrases instead of subordinate clauses",
    "title": "Infinitive phrases instead of subordinate clauses",
    "shortExplanation": "Replaces wordy that-clauses with sleek infinitive structures (Verb + Object + to + V, or 'seem/happen to + V').",
    "longExplanation": "Complex infinitive (Complex Object) replaces the subordinate clause:\nI want + object + to-infinitive: I want her to stay.\nAfter see, hear, watch, let, make, have - infinitive without to:\nI saw her leave. / She made him cry. / Let me help.\nIn the passive - with to: He was made to pay.\nConstructions with seem, appear, happen, prove + to-inf:\nShe seems to know. / He happened to be there.",
    "formation": "Subject + Verb (+ Object) + to + Base Verb",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "I need you to sign this document.",
        "translation": "I need you to sign this document."
      },
      {
        "sentence": "She was made to apologise publicly.",
        "translation": "She was forced to publicly apologize."
      },
      {
        "sentence": "He seemed to have forgotten everything.",
        "translation": "He seemed to have forgotten everything."
      }
    ]
  },
  {
    "id": "en_c2_14",
    "language": "en",
    "pattern": "Future Perfect Continuous",
    "title": "Future Perfect Continuous: will have been + V-ing",
    "shortExplanation": "Measures the total duration an ongoing activity will have reached by a specific future point.",
    "longExplanation": "Future Perfect Continuous = will have been + V-ing\nEmphasis on the duration of an action that will last until a certain point in the future. Often answers the question “How long by then?”\nOften used with by (the time), for, when: By Monday, she will have been working on this project for three weeks.",
    "formation": "Subject + will + have + been + V-ing (+ for + Duration)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "By next year, I will have been learning English for five years.",
        "translation": "By next year I will have been studying English for five years."
      },
      {
        "sentence": "When we arrive, she will have been waiting for two hours.",
        "translation": "When we arrive, she will already have been waiting for two hours."
      }
    ]
  },
  {
    "id": "en_c2_15",
    "language": "en",
    "pattern": "Coordination of tenses",
    "title": "Sequence of tenses",
    "shortExplanation": "Aligns subordinate-clause tenses with a past main verb (sequence of tenses) in complex indirect reporting.",
    "longExplanation": "In complex sentences, the verb of the subordinate clause agrees in time with the main one.\nIf the main verb is in the past:\n• Present Simple → Past Simple: he said it was true\n• Past Simple → Past Perfect: she said she had seen it\n• Present Perfect → Past Perfect: he said he had finished\n• will → would; can → could; may → might; is → was",
    "formation": "Past Main Verb + Backshifted Subordinate Clause (had been V-ing / would + V)",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "He told me that he had been living there for years.",
        "translation": "He told me that he had lived there for many years."
      },
      {
        "sentence": "She said the Earth moves around the Sun.",
        "translation": "She said that the Earth moves around the Sun."
      }
    ]
  },
  {
    "id": "en_c2_16",
    "language": "en",
    "pattern": "Coordinating conjunctions",
    "title": "Coordinating conjunctions: and, but, or, nor, for, yet, so",
    "shortExplanation": "Links grammatically equal words, phrases, or independent clauses using FANBOYS (for, and, nor, but, or, yet, so).",
    "longExplanation": "Coordinating conjunctions connect equivalent parts of a sentence.\nSeven Basic (acronym FANBOYS):\n• for = because (formal): She left, for she was tired.\n• and = and (adding)\n• nor = and not (Neither/Nor... inversion!): She didn't call, nor did she write.\n• but = but (contrast)\n• or = or (alternative)\n• yet = however (contrast, more formal but)\n• so = therefore (consequence)",
    "formation": "Clause 1, + for / and / nor / but / or / yet / so + Clause 2",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "She was tired, yet she kept working.",
        "translation": "She was tired, but continued to work."
      },
      {
        "sentence": "He didn't study, nor did he attend class.",
        "translation": "He didn't study or go to classes."
      }
    ]
  },
  {
    "id": "en_c2_17",
    "language": "en",
    "pattern": "Subordinating conjunctions",
    "title": "Subordinating conjunctions: although, whereas, provided, unless...",
    "shortExplanation": "Connects dependent clauses of contrast, condition, or cause (although, whereas, provided that, unless, given that, in case).",
    "longExplanation": "Subordinating conjunctions introduce subordinate clauses.\nBy value:\n• Time: when, while, as, after, before, until, once, as soon as, whenever\n• Reasons: because, since, as, given that, seeing that\n• Conditions: if, unless, provided, as long as, in case, supposing\n• Goals: so that, in order that, best\n• Concessions: although, even though, whereas, while, however",
    "formation": "Main Clause + Subordinating Conjunction + Dependent Clause",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "Seeing that the deadline had passed, we cancelled the meeting.",
        "translation": "Since the deadline passed, we canceled the meeting."
      },
      {
        "sentence": "Lest she forget, he sent her a reminder.",
        "translation": "So that she wouldn't forget, he sent her a reminder."
      }
    ]
  },
  {
    "id": "en_c2_18",
    "language": "en",
    "pattern": "Comma, semicolon and colon",
    "title": "Comma, semicolon and colon",
    "shortExplanation": "Clarifies sentence structure with commas (clause/list separation), semicolons (closely linked clauses), and colons (explanations/lists).",
    "longExplanation": "Comma:\n• Before coordinating conjunctions FANBOYS between independent clauses.\n• After introductory words/turns of phrase: However, she decided to stay.\n• In the enumerations (Oxford comma - before the last and): apples, oranges, and bananas.\nSemicolon (;): connects two independent clauses without a conjunction.\nShe was tired; she went to bed\nColon (:): introduces a list, explanation, quotation.",
    "formation": "Clause 1, + FANBOYS + Clause 2  |  Clause 1; Clause 2  |  Intro: Explanation/List",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "However, the results were inconclusive; further research is required.",
        "translation": "However, the results are mixed; further research is required."
      },
      {
        "sentence": "The company has three priorities: efficiency, innovation, and sustainability.",
        "translation": "The company has three priorities: efficiency, innovation and sustainability."
      }
    ]
  },
  {
    "id": "en_c2_19",
    "language": "en",
    "pattern": "Dash, apostrophe and quotation marks",
    "title": "Dash, apostrophe and quotation marks",
    "shortExplanation": "Uses em dashes for emphatic asides, apostrophes for possession/contraction (it's vs. its), and quotation marks for direct speech.",
    "longExplanation": "Dash (—): highlights a plug-in construction (stronger than a comma): The solution - though expensive - proven effective.\nApostrophe:\n• Abbreviations: it's = it is; don't; they're\n• Possessive case: John's book; the students' results\n• \nQuotes: AmE - double (\"text\"), BrE - single ('text').",
    "formation": "Em dash (— aside —)  |  Apostrophe (it's vs. its)  |  \"Direct quote\"",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "The project — launched in 2020 — exceeded all expectations.",
        "translation": "The project, launched in 2020, exceeded all expectations."
      },
      {
        "sentence": "It's important to check its settings before use.",
        "translation": "It is important to check its settings before using it."
      }
    ]
  },
  {
    "id": "en_c2_20",
    "language": "en",
    "pattern": "Special and indirect questions in academic text",
    "title": "Special and indirect questions in academic text",
    "shortExplanation": "Embeds research or analytical questions smoothly into formal statements using statement word order and 'whether/what/how'.",
    "longExplanation": "In academic texts, direct questions are replaced by indirect ones (interrogative clauses).\nAn indirect question is a subordinate clause with the usual word order (without inversion, without do).\nIntroductory words: whether, if (yes/no), what, where, when, how, why, which.\nExample: What does this data show? → The question is what this data shows.",
    "formation": "The question is whether + S + V  |  I wonder what / how + S + V",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "I wonder whether the hypothesis is correct.",
        "translation": "I wonder if the hypothesis is true."
      },
      {
        "sentence": "The study examines how social media affects behaviour.",
        "translation": "The study examines how social media influences behavior."
      }
    ]
  },
  {
    "id": "en_a1_25",
    "language": "en",
    "pattern": "Let's + Verb",
    "title": "Let's + Verb (Making Suggestions)",
    "shortExplanation": "Used to invite someone to do something together with you right now or soon.",
    "longExplanation": "\"Let's\" is the short form of \"Let us\". Always follow it with the base form of a verb (no \"to\", no \"-ing\"). In negative suggestions, use \"Let's not + Verb\".",
    "formation": "Let's + Base Verb (+ Object)",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "Let's take a quick break before the next lesson.",
        "translation": "Shall we take a short break before the next lesson?"
      },
      {
        "sentence": "Let's not wait any longer; the train leaves in five minutes.",
        "translation": "Let us not wait longer because the train departs in five minutes."
      }
    ]
  },
  {
    "id": "en_a1_26",
    "language": "en",
    "pattern": "How about / What about + Noun / V-ing?",
    "title": "How about / What about + Noun / V-ing?",
    "shortExplanation": "Friendly way to suggest an idea, offer an option, or check how someone feels about something.",
    "longExplanation": "In everyday conversation, both \"How about...?\" and \"What about...?\" are followed by a noun, pronoun, or an -ing verb (gerund). \"What about\" can also redirect a question back to someone (e.g. \"I'm fine, what about you?\").",
    "formation": "How about / What about + Noun / V-ing?",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "How about ordering pizza for dinner tonight?",
        "translation": "Would you like to order pizza for dinner tonight?"
      },
      {
        "sentence": "What about meeting at the café around three?",
        "translation": "Should we meet at the coffee shop around three o'clock?"
      }
    ]
  },
  {
    "id": "en_a1_27",
    "language": "en",
    "pattern": "Would like (to + Verb)",
    "title": "Would like + Noun / to + Verb (Polite Desires & Offers)",
    "shortExplanation": "Polite way to say what you want or to offer something to someone.",
    "longExplanation": "Instead of \"I want\", speakers use \"I would like\" (often contracted to \"I'd like\") to sound polite and natural in restaurants, shops, and requests. Always include \"to\" before a verb.",
    "formation": "Subject + would like + Noun / to + Base Verb",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I'd like a cup of green tea without sugar, please.",
        "translation": "Could I please have a cup of unsweetened green tea?"
      },
      {
        "sentence": "Would you like to sit near the window?",
        "translation": "Do you prefer sitting by the window?"
      }
    ]
  },
  {
    "id": "en_a1_28",
    "language": "en",
    "pattern": "Be going to + Verb",
    "title": "Be going to + Verb (Planned Future & Present Evidence)",
    "shortExplanation": "Expresses plans you have already decided on, or predictions based on signs right in front of you.",
    "longExplanation": "Conjugate \"be\" (am/is/are) to match the subject, then add \"going to\" + base verb. In fast spoken English, \"going to\" often sounds like \"gonna\".",
    "formation": "Subject + am/is/are + going to + Base Verb",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "I'm going to start a new notebook for vocabulary tomorrow.",
        "translation": "My plan is to begin a fresh vocabulary notebook tomorrow."
      },
      {
        "sentence": "Look at those dark clouds—it's going to rain soon.",
        "translation": "Those dark clouds show that rain is coming soon."
      }
    ]
  },
  {
    "id": "en_a1_29",
    "language": "en",
    "pattern": "Want to / Need to + Verb",
    "title": "Want to / Need to + Verb (Wishes & Necessities)",
    "shortExplanation": "Combines a desire (want) or necessity (need) directly with a second action using \"to\".",
    "longExplanation": "Both verbs connect to another verb through \"to + base verb\". In negative sentences, use \"don't/doesn't want to\" or \"don't/doesn't need to\". Watch out: \"want to\" often reduces to \"wanna\" in casual speech.",
    "formation": "Subject + want(s)/need(s) + to + Base Verb",
    "level": "CEFR A1",
    "examples": [
      {
        "sentence": "You need to restart the app after changing the language.",
        "translation": "Restarting the app is required once you switch languages."
      },
      {
        "sentence": "I want to improve my listening speed this year.",
        "translation": "My goal this year is to understand faster speech."
      }
    ]
  },
  {
    "id": "en_a2_27",
    "language": "en",
    "pattern": "Be able to + Verb",
    "title": "Be able to + Verb (Ability Across All Tenses)",
    "shortExplanation": "Works just like \"can\", especially in future, perfect, and infinitive forms where \"can\" is missing.",
    "longExplanation": "Because modal \"can\" only has present (can) and past (could) forms, use \"be able to\" after \"will\", \"might\", \"have been\", or \"to\". For a single difficult past achievement, \"was/were able to\" sounds more natural than \"could\".",
    "formation": "Subject + be (am/is/are/was/were/will be) + able to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "With daily practice, you'll be able to follow native podcasts.",
        "translation": "Daily practice will give you the ability to understand native podcasts."
      },
      {
        "sentence": "Luckily, we were able to fix the bug before the demo.",
        "translation": "Fortunately, we managed to solve the bug prior to the presentation."
      }
    ]
  },
  {
    "id": "en_a2_28",
    "language": "en",
    "pattern": "Have to / Don't have to + Verb",
    "title": "Have to / Don't have to + Verb (Obligation vs. No Necessity)",
    "shortExplanation": "\"Have to\" states a rule or outside necessity; \"don't have to\" means it is optional, NOT forbidden.",
    "longExplanation": "Notice the huge difference in the negative: \"mustn't\" means it is forbidden, whereas \"don't have to\" means you are free to choose—it isn't necessary.",
    "formation": "Subject + (don't / doesn't / didn't) have to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Do we have to memorize every single word on this list?",
        "translation": "Is memorizing every single word in the list required?"
      },
      {
        "sentence": "You don't have to pay right away; the first week is free.",
        "translation": "Immediate payment isn't required since the first week costs nothing."
      }
    ]
  },
  {
    "id": "en_a2_29",
    "language": "en",
    "pattern": "Too + adj/adv + to + Verb",
    "title": "Too + Adjective/Adverb + (for someone) + to + Verb",
    "shortExplanation": "Means something goes beyond the right limit, making an action impossible or undesirable.",
    "longExplanation": "\"Too\" has a negative result here: the suitcase is so heavy that you cannot lift it. Optionally insert \"for + person\" before \"to + Verb\" to specify who is affected.",
    "formation": "too + Adjective/Adverb + (for + Object) + to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "The box was too heavy for me to carry upstairs alone.",
        "translation": "Because the box was excessively heavy, I couldn't bring it upstairs by myself."
      },
      {
        "sentence": "He spoke too fast for beginners to catch every phrase.",
        "translation": "His speech was too rapid for beginners to understand each phrase."
      }
    ]
  },
  {
    "id": "en_a2_30",
    "language": "en",
    "pattern": "Adj/Adv + enough + (to + Verb)",
    "title": "Adjective/Adverb + enough + (for someone) + to + Verb",
    "shortExplanation": "Means having the required degree or amount to make something possible.",
    "longExplanation": "Watch the word order! With adjectives and adverbs, \"enough\" goes AFTER the word (\"warm enough\", NOT \"enough warm\"). With nouns, \"enough\" normally goes BEFORE the noun (\"enough time\").",
    "formation": "Adjective/Adverb + enough + (for + Object) + to + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Is the audio clear enough for you to hear the tone?",
        "translation": "Can you hear the tone clearly from this audio?"
      },
      {
        "sentence": "She isn't old enough to drive on her own yet.",
        "translation": "She has not reached the legal age for solo driving yet."
      }
    ]
  },
  {
    "id": "en_a2_31",
    "language": "en",
    "pattern": "Both ... and / Either ... or / Neither ... nor",
    "title": "Correlative Conjunctions (Both...and / Either...or / Neither...nor)",
    "shortExplanation": "Pairs two equal items to include both, offer an A-or-B choice, or exclude both.",
    "longExplanation": "\"Both A and B\" always takes a plural verb. With \"either A or B\" and \"neither A nor B\", the verb agrees with B (the closer noun). Avoid double negatives after \"neither...nor\".",
    "formation": "Both A and B / Either A or B / Neither A nor B",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Either you turn in the draft today or we postpone the launch.",
        "translation": "You must submit the draft today, otherwise the launch gets delayed."
      },
      {
        "sentence": "Neither Tom nor Sarah knew the meeting had moved online.",
        "translation": "Both Tom and Sarah were unaware that the meeting switched online."
      }
    ]
  },
  {
    "id": "en_a2_32",
    "language": "en",
    "pattern": "Make / Let + Object + Base Verb",
    "title": "Make / Let + Object + Base Verb (Causative & Permission)",
    "shortExplanation": "\"Make someone do\" means causing or forcing a reaction; \"let someone do\" means allowing them.",
    "longExplanation": "Notice there is NO \"to\" before the second verb in active sentences (say \"let me explain\", NEVER \"let me to explain\"). For permission, \"allow someone to do\" requires \"to\", while \"let\" drops it.",
    "formation": "Subject + make/let + Object + Base Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Please let me explain what happened before you decide.",
        "translation": "Allow me to explain the situation prior to making a decision."
      },
      {
        "sentence": "That sudden twist made the whole audience gasp.",
        "translation": "The unexpected twist caused everyone in the audience to gasp."
      }
    ]
  },
  {
    "id": "en_a2_33",
    "language": "en",
    "pattern": "Each other / One another",
    "title": "Each other / One another (Reciprocal Pronouns)",
    "shortExplanation": "Shows a mutual action shared back and forth between two or more people.",
    "longExplanation": "Do not confuse \"themselves\" (each acts on self) with \"each other\" (A acts on B and B acts on A). Traditionally \"each other\" fits two people and \"one another\" fits three or more, though modern speakers often interchange them.",
    "formation": "Plural Subject + Verb (+ Preposition) + each other / one another",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Good language partners always correct each other kindly.",
        "translation": "Supportive study partners give gentle corrections back and forth."
      },
      {
        "sentence": "They hadn't seen one another since university graduation.",
        "translation": "All of them had remained out of touch since graduating from college."
      }
    ]
  },
  {
    "id": "en_a2_34",
    "language": "en",
    "pattern": "As soon as + Clause",
    "title": "As soon as + Clause (Immediate Sequence)",
    "shortExplanation": "Links two events where the second happens right after the first completes.",
    "longExplanation": "Even when talking about the future, use present simple (NOT \"will\") inside the \"as soon as\" clause: \"I'll call you as soon as I land\" (NOT \"as soon as I will land\").",
    "formation": "Main Clause + as soon as + Subject + Present/Past Verb",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Text me as soon as you get back home safely.",
        "translation": "Send me a message right after arriving home safely."
      },
      {
        "sentence": "As soon as the subtitles loaded, she started shadowing.",
        "translation": "The moment the subtitles appeared, she began repeating after the speaker."
      }
    ]
  },
  {
    "id": "en_a2_35",
    "language": "en",
    "pattern": "So + adj/adv + that + Clause",
    "title": "So + Adjective/Adverb + that + Clause (Cause & Extreme Result)",
    "shortExplanation": "Shows how an intense quality leads directly to a noticeable result.",
    "longExplanation": "Compare \"so + adjective/adverb + that\" with \"such + (a/an) + noun phrase + that\". In casual speech, \"that\" is frequently dropped (\"I was so tired I fell asleep immediately\").",
    "formation": "so + Adjective/Adverb + (that) + Result Clause",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I was so exhausted that I fell asleep before the intro ended.",
        "translation": "Extreme tiredness caused me to fall asleep before the intro finished."
      },
      {
        "sentence": "He explained the idiom so clearly that everyone smiled.",
        "translation": "His explanation of the idiom was clear enough for all listeners to get it."
      }
    ]
  },
  {
    "id": "en_b1_28",
    "language": "en",
    "pattern": "Had better + Verb",
    "title": "Had better + Verb (Strong Advice & Warning)",
    "shortExplanation": "Gives urgent advice about what someone should do now, often implying trouble if they don't.",
    "longExplanation": "Even though \"had\" looks past, \"had better\" (almost always contracted to \"'d better\") refers to the present or immediate future. Negate it as \"had better not + Verb\" (never \"hadn't better\").",
    "formation": "Subject + had better ('d better) (+ not) + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "You'd better save a backup copy before updating the settings.",
        "translation": "It's wise to back up your copy now so nothing goes wrong during the update."
      },
      {
        "sentence": "We had better not stay out too late before tomorrow's exam.",
        "translation": "We really shouldn't stay out late tonight given tomorrow's exam."
      }
    ]
  },
  {
    "id": "en_b1_29",
    "language": "en",
    "pattern": "Would rather + Verb (than)",
    "title": "Would rather + Verb (+ than) (Personal Preference)",
    "shortExplanation": "States what you prefer to do in a specific situation rather than another option.",
    "longExplanation": "Follow \"would rather\" ('d rather) directly with a base verb (no \"to\"). Use \"than\" + base verb for the less preferred choice, or \"would rather not + Verb\" to decline politely.",
    "formation": "Subject + would rather ('d rather) (+ not) + Base Verb (+ than + Base Verb)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I'd rather watch with target-language captions than read a summary.",
        "translation": "I prefer watching videos with target-language captions over reading summaries."
      },
      {
        "sentence": "Thanks for inviting me, but I'd rather stay home tonight.",
        "translation": "I appreciate the invite, though my preference is to stay in tonight."
      }
    ]
  },
  {
    "id": "en_b1_30",
    "language": "en",
    "pattern": "Be supposed to + Verb",
    "title": "Be supposed to + Verb (Expectation, Schedule & Rules)",
    "shortExplanation": "Describes what is expected, scheduled, or considered the right rule—often hinting reality differs.",
    "longExplanation": "In present tense it conveys duty or common belief (\"this dish is supposed to be spicy\"). In past tense (\"was/were supposed to\"), it usually implies the plan didn't actually happen.",
    "formation": "Subject + be + supposed to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "You're supposed to submit your summary by Friday noon.",
        "translation": "The expectation is that your summary is handed in before noon on Friday."
      },
      {
        "sentence": "Our flight was supposed to arrive an hour ago.",
        "translation": "The schedule had our flight landing an hour earlier, but it is delayed."
      }
    ]
  },
  {
    "id": "en_b1_31",
    "language": "en",
    "pattern": "Be allowed to + Verb",
    "title": "Be allowed to + Verb (Permission Across Tenses)",
    "shortExplanation": "Expresses official or social permission in any tense, including future and past.",
    "longExplanation": "Just as \"be able to\" covers all tenses for \"can\", \"be allowed to\" supplies past, future, and perfect forms for permission. Negative forms (\"aren't allowed to\") state rules clearly.",
    "formation": "Subject + be (+ not) + allowed to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Visitors aren't allowed to use flash photography inside the gallery.",
        "translation": "Flash photos are prohibited for visitors in the gallery."
      },
      {
        "sentence": "Will students be allowed to bring dictionaries to the test?",
        "translation": "Are students permitted to use dictionaries during the upcoming test?"
      }
    ]
  },
  {
    "id": "en_b1_32",
    "language": "en",
    "pattern": "Be / Get used to + Noun / V-ing",
    "title": "Be used to / Get used to + Noun / V-ing (Familiarity vs. Adapting)",
    "shortExplanation": "\"Be used to\" means something already feels normal; \"get used to\" describes the process of adapting.",
    "longExplanation": "CRITICAL TRAP: Here \"to\" is a preposition, NOT an infinitive marker! Therefore it is followed by a NOUN or V-ing (\"I'm used to waking up early\"), never a base verb. Contrast with \"used to + Base Verb\" (past habit).",
    "formation": "Subject + be / get + used to + Noun / V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "It took a month, but I finally got used to hearing fast speech.",
        "translation": "After a month, rapid speech gradually started feeling normal to me."
      },
      {
        "sentence": "She's used to working under tight deadlines.",
        "translation": "Tight deadlines already feel completely normal to her."
      }
    ]
  },
  {
    "id": "en_b1_33",
    "language": "en",
    "pattern": "By the time + Clause",
    "title": "By the time + Clause (Completion Before Another Point)",
    "shortExplanation": "Shows that one event finishes or reaches a state before another moment in past or future time.",
    "longExplanation": "Pair past-reference \"by the time + Past Simple\" with Past Perfect (\"had + V3\") in the main clause. Pair future-reference \"by the time + Present Simple\" with Future Perfect (\"will have + V3\") or a future state.",
    "formation": "By the time + S1 + Verb (Present/Past), S2 + will have V3 / had V3",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "By the time we reached the theater, the opening scene had already started.",
        "translation": "The opening scene started prior to our arrival at the theater."
      },
      {
        "sentence": "I'll have reviewed all the flashcards by the time dinner is ready.",
        "translation": "Before dinner is served, my flashcard review will be complete."
      }
    ]
  },
  {
    "id": "en_b1_34",
    "language": "en",
    "pattern": "Prefer A to B / Prefer to V rather than V",
    "title": "Prefer A to B / Prefer to V rather than V (General Preferences)",
    "shortExplanation": "Expresses lasting likes and preferences between nouns, activities, or actions.",
    "longExplanation": "Use \"to\" (NOT \"than\") between two nouns or V-ing forms (\"prefer tea to coffee\", \"prefer reading to watching\"). Between two base-verb actions, use \"prefer to + V + rather than (+ V)\".",
    "formation": "prefer + Noun/V-ing + to + Noun/V-ing  |  prefer to + V + rather than + V",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I prefer listening to real podcasts to memorizing isolated word lists.",
        "translation": "I like learning through podcasts more than rote word-list study."
      },
      {
        "sentence": "She prefers to work from home rather than commute two hours a day.",
        "translation": "Working remotely suits her better than spending two hours commuting."
      }
    ]
  },
  {
    "id": "en_b1_35",
    "language": "en",
    "pattern": "Get + Object + to + Verb",
    "title": "Get + Object + to + Verb (Persuasive Causative)",
    "shortExplanation": "Means convincing, asking, or arranging for someone to do something—unlike \"make\", it requires \"to\".",
    "longExplanation": "Compare the three causatives: \"make sb do\" (force/cause, no to), \"have sb do\" (assign/request, no to), and \"get sb to do\" (persuade or manage to convince someone, WITH \"to\").",
    "formation": "Subject + get + Person + to + Base Verb",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "How did you get your brother to help with the video edit?",
        "translation": "How did you persuade your brother to assist with editing the video?"
      },
      {
        "sentence": "I finally got my pronunciation coach to slow down the playback.",
        "translation": "I managed to ask my coach to reduce the playback speed."
      }
    ]
  },
  {
    "id": "en_b2_30",
    "language": "en",
    "pattern": "Can't help + V-ing",
    "title": "Can't help + V-ing (Uncontrollable Impulse)",
    "shortExplanation": "Means you cannot stop yourself from doing or feeling something, even if you try.",
    "longExplanation": "Always follow \"can't help\" (or past \"couldn't help\") with a gerund (V-ing), never a to-infinitive. Wait—watch out for the idiom \"can't help it\" (\"I couldn't help it!\"). An alternative formal variant is \"can't help but + Base Verb\".",
    "formation": "Subject + can't / couldn't help + V-ing",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I couldn't help laughing when the cat jumped onto his keyboard.",
        "translation": "It was impossible for me to hold back my laugh when the cat hopped on his keyboard."
      },
      {
        "sentence": "She can't help noticing small grammar slips in movie subtitles.",
        "translation": "She automatically notices tiny subtitle mistakes without trying."
      }
    ]
  },
  {
    "id": "en_b2_31",
    "language": "en",
    "pattern": "It's no use / There's no point + V-ing",
    "title": "It's no use / There's no point (in) + V-ing (Futility)",
    "shortExplanation": "Says an action brings no benefit and is a waste of time or effort.",
    "longExplanation": "Both frames take a gerund (V-ing) rather than a to-infinitive. With \"There's no point\", the preposition \"in\" is optional before V-ing.",
    "formation": "It's no use + V-ing  |  There's no point (in) + V-ing",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "It's no use worrying about mistakes you already corrected.",
        "translation": "Fretting over mistakes that have already been fixed achieves nothing."
      },
      {
        "sentence": "There's no point waiting any longer—the last bus just left.",
        "translation": "Waiting further is pointless since the final bus already departed."
      }
    ]
  },
  {
    "id": "en_b2_32",
    "language": "en",
    "pattern": "Be bound to + Verb",
    "title": "Be bound to + Verb (Near Certainty)",
    "shortExplanation": "States that something is almost certain or inevitable based on how things work.",
    "longExplanation": "Speakers use \"be bound to\" when they feel confident about an outcome—either reassuring someone (\"you're bound to improve\") or warning of predictable snags (\"mistakes are bound to happen\").",
    "formation": "Subject + be + bound to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "If you listen consistently every day, you're bound to improve.",
        "translation": "Daily consistent listening practically guarantees improvement."
      },
      {
        "sentence": "Small misunderstandings are bound to happen when speaking a new language.",
        "translation": "Minor misunderstandings inevitably occur when practicing a new language."
      }
    ]
  },
  {
    "id": "en_b2_33",
    "language": "en",
    "pattern": "Be about to + Verb",
    "title": "Be about to + Verb (Immediate Future)",
    "shortExplanation": "Signals an action that is only seconds or moments away from happening.",
    "longExplanation": "Do NOT add specific time expressions like \"next week\" with \"be about to\"—it is strictly for the immediate moment (often paired with \"just\"). In negative form (\"not about to\"), it can idiomatically mean refusing to do something.",
    "formation": "Subject + be (+ just) + about to + Base Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Hold on—the live stream is about to start!",
        "translation": "Wait a moment because the live broadcast begins in seconds."
      },
      {
        "sentence": "I was just about to text you when you called.",
        "translation": "I was moments away from messaging you right when your call came in."
      }
    ]
  },
  {
    "id": "en_b2_34",
    "language": "en",
    "pattern": "The + comparative, the + comparative",
    "title": "The + Comparative ..., the + Comparative ... (Proportional Change)",
    "shortExplanation": "Shows that two things rise or fall together in direct proportion.",
    "longExplanation": "Place a comparative adjective/adverb (\"more\", \"sooner\", \"harder\", \"easier\") right after \"The\" in both halves. Very common in short proverbs like \"The sooner, the better\".",
    "formation": "The + Comparative (+ S + V), the + Comparative (+ S + V)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The more you read aloud, the more natural your rhythm becomes.",
        "translation": "Increased reading aloud directly improves how natural your rhythm sounds."
      },
      {
        "sentence": "The sooner we start preparing, the less stressful the deadline will feel.",
        "translation": "Starting early reduces stress as the deadline approaches."
      }
    ]
  },
  {
    "id": "en_b2_35",
    "language": "en",
    "pattern": "No matter + wh-word",
    "title": "No matter + Wh-word (Universal Concession)",
    "shortExplanation": "Means the main point remains true regardless of the situation, degree, or person.",
    "longExplanation": "Pair \"no matter\" with \"how\", \"what\", \"who\", \"where\", or \"when\". Keep present simple (NOT future \"will\") inside the clause: \"no matter what happens\" (equally interchangeable with \"whatever happens\").",
    "formation": "No matter + how/what/who/where/when (+ adj/adv) + Subject + Verb",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "No matter how busy the week gets, try to review ten cards.",
        "translation": "Even during your busiest week, aim to review ten flashcards."
      },
      {
        "sentence": "Call me right away, no matter what time it is.",
        "translation": "Feel free to phone me immediately regardless of the hour."
      }
    ]
  },
  {
    "id": "en_b2_36",
    "language": "en",
    "pattern": "Have / Get + Object + Past Participle (V3)",
    "title": "Have / Get + Object + Past Participle (Causative Passive)",
    "shortExplanation": "Used when you arrange for someone else to do a service for you, or when something unfortunate happens to you.",
    "longExplanation": "Focus on the object receiving the action (past participle V3), not who performs it (\"I had my laptop fixed\", meaning a technician fixed it). \"Get\" sounds slightly more informal than \"have\".",
    "formation": "Subject + have / get + Object + Past Participle (V3)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "I need to get my car repaired before our road trip.",
        "translation": "I must arrange for a mechanic to fix my car prior to our trip."
      },
      {
        "sentence": "She had her passport stolen at the crowded station.",
        "translation": "Her passport was unfortunately stolen while she was at the station."
      }
    ]
  },
  {
    "id": "en_c1_18",
    "language": "en",
    "pattern": "Not until ... did + S + Verb",
    "title": "Not until ... + Auxiliary Inversion (Delayed Realization)",
    "shortExplanation": "Dramatically highlights the exact moment when something finally happened after a long delay.",
    "longExplanation": "Notice WHERE inversion happens: NOT in the first \"until\" phrase/clause, ONLY in the MAIN clause! Put \"did/had/was/could\" right before the main subject.",
    "formation": "Not until + Time / Clause + did/had/aux + Subject + Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Not until she replayed the clip did she notice the subtle pun.",
        "translation": "She only caught the subtle wordplay once she watched the clip again."
      },
      {
        "sentence": "Not until midnight did the street noise finally die down.",
        "translation": "The loud street noise continued all evening until midnight."
      }
    ]
  },
  {
    "id": "en_c1_19",
    "language": "en",
    "pattern": "Little did + S + know / realize",
    "title": "Little did + Subject + know / realize (Dramatic Unawareness)",
    "shortExplanation": "Narrative structure highlighting how unaware someone was of a major looming surprise.",
    "longExplanation": "Placing negative adverb \"Little\" first triggers auxiliary inversion (\"did/does + Subject + base verb\"). Frequent in storytelling, documentaries, and YouTube commentary.",
    "formation": "Little + did/does + Subject + know/realize/suspect (+ that + Clause)",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Little did he know that one ten-minute video would spark his career.",
        "translation": "He had no idea at the time that a short video would launch his career."
      },
      {
        "sentence": "Little did they realize how fast the deadline was approaching.",
        "translation": "They completely underestimated how close the deadline was."
      }
    ]
  },
  {
    "id": "en_c1_20",
    "language": "en",
    "pattern": "No sooner ... than / Hardly ... when",
    "title": "No sooner ... than / Hardly ... when (Instant Succession)",
    "shortExplanation": "Emphasizes that the second event happened almost the very second the first finished.",
    "longExplanation": "Keep the fixed pairs strictly matched: \"No sooner\" ALWAYS pairs with \"than\", while \"Hardly / Scarcely\" ALWAYS pairs with \"when\". Inverted \"had + Subject + V3\" follows the opener.",
    "formation": "No sooner had S V3 than S V2  |  Hardly had S V3 when S V2",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "No sooner had we sat down to eat than the phone rang.",
        "translation": "The phone rang the exact instant we took our seats to eat."
      },
      {
        "sentence": "Hardly had the speaker finished introducing the topic when hands went up.",
        "translation": "Questions started immediately upon finishing the topic intro."
      }
    ]
  },
  {
    "id": "en_c1_21",
    "language": "en",
    "pattern": "Were + Subject + to + Verb",
    "title": "Were + Subject + to + Verb (Inverted Hypothetical Conditional)",
    "shortExplanation": "Formal alternative to \"If + Subject + were to + Verb\" for unlikely or strategic scenarios.",
    "longExplanation": "Drop \"if\" and invert \"Were\" before the subject—ideal in business proposals, academic essays, and diplomatic discussions.",
    "formation": "Were + Subject + to + Base Verb, Subject + would/could/might + Base Verb",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "Were we to accept that offer, we would need to expand the team.",
        "translation": "If we decided to accept that offer, expanding the team would be necessary."
      },
      {
        "sentence": "Were the platform to lose offline caching, commuters would struggle.",
        "translation": "If offline caching disappeared from the platform, commuters would face issues."
      }
    ]
  },
  {
    "id": "en_c1_22",
    "language": "en",
    "pattern": "But for + Noun Phrase",
    "title": "But for + Noun Phrase (Counterfactual 'Without')",
    "shortExplanation": "Formal concise way to say \"If it hadn't been for...\" or \"Without...\".",
    "longExplanation": "Follow \"But for\" with a noun phrase, then state the imagined outcome with \"would / would have + V3\". Frequently expresses gratitude or credits a decisive factor.",
    "formation": "But for + Noun Phrase, Subject + would (have) + Verb/V3",
    "level": "CEFR C1",
    "examples": [
      {
        "sentence": "But for your quick note, I would have walked into the wrong room.",
        "translation": "If not for your quick message, I'd have entered the wrong room."
      },
      {
        "sentence": "But for steady community feedback, the project might have stalled.",
        "translation": "Without ongoing input from the community, the project could have stopped."
      }
    ]
  },
  {
    "id": "en_c2_21",
    "language": "en",
    "pattern": "Be that as it may / Suffice it to say",
    "title": "Rhetorical Concession & Summation (Be that as it may / Suffice it to say)",
    "shortExplanation": "High-register discourse frames that pivot gracefully after conceding a point or condense a complex story.",
    "longExplanation": "Use \"Be that as it may\" (= even so, regardless) to acknowledge an earlier claim while steering back to your main argument. Use \"Suffice it to say\" (= all you really need to know is...) to skip minor details and deliver the punchline.",
    "formation": "Be that as it may, + Main Clause  |  Suffice it to say, + Key Summary Clause",
    "level": "CEFR C2",
    "examples": [
      {
        "sentence": "The timeline looks aggressive; be that as it may, we have the full team ready.",
        "translation": "The schedule is tight; nevertheless, our entire team is prepared."
      },
      {
        "sentence": "Suffice it to say, nobody left that keynote feeling uninspired.",
        "translation": "To sum it up briefly, everyone walked out inspired by the keynote."
      }
    ]
  },
  {
    "id": "en_a2_36",
    "language": "en",
    "pattern": "wake up",
    "title": "wake up (Phrasal Verb)",
    "shortExplanation": "Stop sleeping, or rouse someone from sleep.",
    "longExplanation": "Separable phrasal verb when waking another person (\"wake me up\"). In everyday speech it can also mean suddenly becoming alert or aware.",
    "formation": "Subject + wake (sb) up",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "I usually wake up around seven before making coffee.",
        "translation": "I usually wake up around seven before making coffee."
      },
      {
        "sentence": "Could you wake me up if I fall asleep on the train?",
        "translation": "Could you wake me up if I fall asleep on the train?"
      }
    ]
  },
  {
    "id": "en_a2_37",
    "language": "en",
    "pattern": "go back",
    "title": "go back (Phrasal Verb)",
    "shortExplanation": "Return to an earlier place, time, or previous point in a discussion.",
    "longExplanation": "Often takes \"to\" before a destination or earlier topic. In idiomatic speech, \"We go back years\" means we have known each other for years.",
    "formation": "Subject + go back (+ to + Place/Topic)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Let's go back to the previous slide for a moment.",
        "translation": "Let's go back to the previous slide for a moment."
      },
      {
        "sentence": "She plans to go back to her hometown next month.",
        "translation": "She plans to go back to her hometown next month."
      }
    ]
  },
  {
    "id": "en_a2_38",
    "language": "en",
    "pattern": "go out",
    "title": "go out (Phrasal Verb)",
    "shortExplanation": "Leave home for social fun, stop burning/shining, or date someone.",
    "longExplanation": "A top everyday verb: going out with friends for dinner, lights going out in a storm, or trends going out of fashion.",
    "formation": "Subject + go out (+ with + Person)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Do you want to go out for noodles after class?",
        "translation": "Do you want to go out for noodles after class?"
      },
      {
        "sentence": "All the street lights suddenly went out during the storm.",
        "translation": "All the street lights suddenly went out during the storm."
      }
    ]
  },
  {
    "id": "en_a2_39",
    "language": "en",
    "pattern": "come on",
    "title": "come on (Phrasal Verb)",
    "shortExplanation": "Encourage someone (\"Hurry up / Try it!\"), express disbelief (\"Seriously?\"), or start operating.",
    "longExplanation": "One of the most frequent spoken fillers in movies and vlogs—listen to the speaker's tone to tell encouragement from playful disbelief.",
    "formation": "Come on! / Subject + come on",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Come on, we're going to miss the opening trailer!",
        "translation": "Come on, we're going to miss the opening trailer!"
      },
      {
        "sentence": "Oh come on, you don't really believe that rumor, do you?",
        "translation": "Oh come on, you don't really believe that rumor, do you?"
      }
    ]
  },
  {
    "id": "en_a2_40",
    "language": "en",
    "pattern": "look after",
    "title": "look after (Phrasal Verb)",
    "shortExplanation": "Take care of a person, pet, plant, or keep something in good condition.",
    "longExplanation": "Inseparable phrasal verb: the object always stays AFTER \"after\" (\"look after him\", never \"look him after\"). Synonym of \"take care of\".",
    "formation": "Subject + look after + Noun/Person",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Can you look after my plants while I travel this week?",
        "translation": "Can you look after my plants while I travel this week?"
      },
      {
        "sentence": "Remember to look after your eyes when studying late.",
        "translation": "Remember to look after your eyes when studying late."
      }
    ]
  },
  {
    "id": "en_a2_41",
    "language": "en",
    "pattern": "look up",
    "title": "look up (Phrasal Verb)",
    "shortExplanation": "Search for a word or fact in a dictionary/online, or gradually improve (\"things are looking up\").",
    "longExplanation": "Separable when looking up information (\"look it up in the dictionary\"). Intransitive when meaning \"improve\".",
    "formation": "Subject + look up + Info  |  look + Info + up",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Just tap any subtitle word to look up its meaning right away.",
        "translation": "Just tap any subtitle word to look up its meaning right away."
      },
      {
        "sentence": "After a rough winter, sales are finally looking up.",
        "translation": "After a rough winter, sales are finally looking up."
      }
    ]
  },
  {
    "id": "en_a2_42",
    "language": "en",
    "pattern": "put on",
    "title": "put on (Phrasal Verb)",
    "shortExplanation": "Wear clothes/accessories, turn on equipment, gain weight, or stage a performance.",
    "longExplanation": "Separable verb with pronouns inside (\"put it on\"). Opposite of \"take off\" for clothing and glasses.",
    "formation": "Subject + put on + Noun / Weight / Show",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Put on your headphones so you can catch every consonant.",
        "translation": "Put on your headphones so you can catch every consonant."
      },
      {
        "sentence": "Don't worry about putting on a bit of weight over the holidays.",
        "translation": "Don't worry about putting on a bit of weight over the holidays."
      }
    ]
  },
  {
    "id": "en_a2_43",
    "language": "en",
    "pattern": "take off",
    "title": "take off (Phrasal Verb)",
    "shortExplanation": "Remove clothes/shoes, leave the ground (airplane), quickly become successful, or take time away from work.",
    "longExplanation": "Both separable (\"take your jacket off\") and intransitive (\"the plane took off\"). Notice how business/channel growth uses \"take off\" (= soar).",
    "formation": "Subject + take off (+ Noun)",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Please take off your wet shoes near the doorway.",
        "translation": "Please take off your wet shoes near the doorway."
      },
      {
        "sentence": "Her cooking channel really took off after that short clip went viral.",
        "translation": "Her cooking channel really took off after that short clip went viral."
      }
    ]
  },
  {
    "id": "en_a2_44",
    "language": "en",
    "pattern": "turn on",
    "title": "turn on (Phrasal Verb)",
    "shortExplanation": "Switch a machine, light, or subtitle feature on so it starts working.",
    "longExplanation": "Opposite of \"turn off\". Remember pronoun placement: always \"turn it on\", NEVER \"turn on it\" (unless meaning \"attack suddenly\").",
    "formation": "Subject + turn on + Device / turn + Device + on",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Turn on dual subtitles if a dialogue moves too quickly.",
        "translation": "Turn on dual subtitles if a dialogue moves too quickly."
      },
      {
        "sentence": "Could you turn on the desk lamp? It's getting dark.",
        "translation": "Could you turn on the desk lamp? It's getting dark."
      }
    ]
  },
  {
    "id": "en_a2_45",
    "language": "en",
    "pattern": "write down",
    "title": "write down (Phrasal Verb)",
    "shortExplanation": "Record words, numbers, or ideas on paper (or in notes) so you do not forget them.",
    "longExplanation": "Separable with object or pronoun inside (\"write them down\"). Slightly more concrete than just \"note\".",
    "formation": "Subject + write down + Noun / write + Noun + down",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "Write down two fresh phrases you hear in every video.",
        "translation": "Write down two fresh phrases you hear in every video."
      },
      {
        "sentence": "Hold on, let me grab a pen and write your address down.",
        "translation": "Hold on, let me grab a pen and write your address down."
      }
    ]
  },
  {
    "id": "en_a2_46",
    "language": "en",
    "pattern": "pick up",
    "title": "pick up (Phrasal Verb)",
    "shortExplanation": "Lift something up, collect someone by car, learn naturally without formal study, or speed up.",
    "longExplanation": "One of English's highest-utility verbs! Separable when lifting/collecting (\"pick me up at six\") and great for language learning (\"pick up slang naturally\").",
    "formation": "Subject + pick up + Noun / Speed / Skill",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "You can pick up natural rhythm just by listening to real conversations.",
        "translation": "You can pick up natural rhythm just by listening to real conversations."
      },
      {
        "sentence": "I'll pick you up outside the station at seven.",
        "translation": "I'll pick you up outside the station at seven."
      }
    ]
  },
  {
    "id": "en_a2_47",
    "language": "en",
    "pattern": "grow up",
    "title": "grow up (Phrasal Verb)",
    "shortExplanation": "Gradually change from a child into an adult, or become more mature in behavior.",
    "longExplanation": "Intransitive: NEVER use an object after \"grow up\"! Compare \"grow up\" (person becoming an adult) with \"bring up\" (parent raising a child).",
    "formation": "Subject + grow up",
    "level": "CEFR A2",
    "examples": [
      {
        "sentence": "She grew up speaking both Vietnamese and English at home.",
        "translation": "She grew up speaking both Vietnamese and English at home."
      },
      {
        "sentence": "It's time to grow up and take responsibility for your choices.",
        "translation": "It's time to grow up and take responsibility for your choices."
      }
    ]
  },
  {
    "id": "en_b1_36",
    "language": "en",
    "pattern": "find out",
    "title": "find out (Phrasal Verb)",
    "shortExplanation": "Discover a hidden or previously unknown fact after checking, reading, or asking.",
    "longExplanation": "Contrast with \"find\" (finding lost keys vs discovering information). Often opens \"that / what / how / if\" clauses.",
    "formation": "Subject + find out (+ about + Noun / Clause)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Watch until the end to find out what caused the glitch.",
        "translation": "Watch until the end to find out what caused the glitch."
      },
      {
        "sentence": "Did you ever find out who left that anonymous comment?",
        "translation": "Did you ever find out who left that anonymous comment?"
      }
    ]
  },
  {
    "id": "en_b1_37",
    "language": "en",
    "pattern": "give up",
    "title": "give up (Phrasal Verb)",
    "shortExplanation": "Stop trying to do something difficult, or quit a regular habit.",
    "longExplanation": "CRITICAL GRAMMAR: Always follow \"give up\" with a NOUN or V-ing (gerund)—never a to-infinitive (\"give up smoking\", NEVER \"give up to smoke\").",
    "formation": "Subject + give up (+ Noun / V-ing)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Don't give up just because the first few scenes feel fast.",
        "translation": "Don't give up just because the first few scenes feel fast."
      },
      {
        "sentence": "He gave up sugary drinks completely three months ago.",
        "translation": "He gave up sugary drinks completely three months ago."
      }
    ]
  },
  {
    "id": "en_b1_38",
    "language": "en",
    "pattern": "go on",
    "title": "go on (Phrasal Verb)",
    "shortExplanation": "Continue doing something, happen (\"What's going on?\"), or move on to the next stage.",
    "longExplanation": "Distinguish \"go on V-ing\" (continue the SAME task) vs \"go on to + Verb\" (finish step A and shift to step B).",
    "formation": "Subject + go on (+ V-ing / to + Verb)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "What's going on in the courtyard right now?",
        "translation": "What's going on in the courtyard right now?"
      },
      {
        "sentence": "Wait—don't stop, go on explaining your main idea!",
        "translation": "Wait—don't stop, go on explaining your main idea!"
      }
    ]
  },
  {
    "id": "en_b1_39",
    "language": "en",
    "pattern": "hold on",
    "title": "hold on (Phrasal Verb)",
    "shortExplanation": "Wait briefly (especially on phone/video calls), grip tightly, or stay strong.",
    "longExplanation": "Used nonstop in everyday English when pausing someone gently (\"Hold on a sec\") or clutching something (\"Hold on to the handrail\").",
    "formation": "Hold on (+ a second) / Subject + hold on (+ to + Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Hold on a second—let me turn the captions back on.",
        "translation": "Hold on a second—let me turn the captions back on."
      },
      {
        "sentence": "Hold on to your ticket until you exit the station.",
        "translation": "Hold on to your ticket until you exit the station."
      }
    ]
  },
  {
    "id": "en_b1_40",
    "language": "en",
    "pattern": "keep on",
    "title": "keep on (Phrasal Verb)",
    "shortExplanation": "Continue doing something stubbornly, repeatedly, or despite obstacles.",
    "longExplanation": "Always takes V-ing directly after \"keep on\". Adds a stronger feeling of persistence or repetition than plain \"keep\".",
    "formation": "Subject + keep on + V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Keep on shadowing short clips and your accent will loosen up.",
        "translation": "Keep on shadowing short clips and your accent will loosen up."
      },
      {
        "sentence": "Why does my phone keep on disconnecting from Bluetooth?",
        "translation": "Why does my phone keep on disconnecting from Bluetooth?"
      }
    ]
  },
  {
    "id": "en_b1_41",
    "language": "en",
    "pattern": "keep up",
    "title": "keep up (Phrasal Verb)",
    "shortExplanation": "Stay at the same speed/level as someone, maintain good habits, or continue good work.",
    "longExplanation": "Add \"with\" before a person, trend, or schedule (\"keep up with rapid speech\"). Alone as encouragement: \"Keep it up!\"",
    "formation": "Subject + keep up (+ with + Noun/Person)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Even native speakers sometimes pause to keep up with rapid jokes.",
        "translation": "Even native speakers sometimes pause to keep up with rapid jokes."
      },
      {
        "sentence": "Your streak hits thirty days tomorrow—keep it up!",
        "translation": "Your streak hits thirty days tomorrow—keep it up!"
      }
    ]
  },
  {
    "id": "en_b1_42",
    "language": "en",
    "pattern": "break down",
    "title": "break down (Phrasal Verb)",
    "shortExplanation": "Stop working (vehicle/machine), lose emotional control, or split complex info into smaller parts.",
    "longExplanation": "Both intransitive (\"the car broke down\") and separable transitive (\"let's break the sentence down chunk by chunk\").",
    "formation": "Subject + break down (+ Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Our bus broke down halfway up the mountain pass.",
        "translation": "Our bus broke down halfway up the mountain pass."
      },
      {
        "sentence": "Let's break this long sentence down into three manageable chunks.",
        "translation": "Let's break this long sentence down into three manageable chunks."
      }
    ]
  },
  {
    "id": "en_b1_43",
    "language": "en",
    "pattern": "bring up",
    "title": "bring up (Phrasal Verb)",
    "shortExplanation": "Mention a subject in conversation, or raise and educate a child.",
    "longExplanation": "Separable: \"Don't bring it up right now.\" Watch how context separates \"mention a topic\" from \"raise children\".",
    "formation": "Subject + bring up + Topic/Child",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Why did she bring up that old argument during lunch?",
        "translation": "Why did she bring up that old argument during lunch?"
      },
      {
        "sentence": "My grandparents brought me up in a small coastal town.",
        "translation": "My grandparents brought me up in a small coastal town."
      }
    ]
  },
  {
    "id": "en_b1_44",
    "language": "en",
    "pattern": "carry on",
    "title": "carry on (Phrasal Verb)",
    "shortExplanation": "Keep doing something after an interruption, or behave excitedly/noisily (British informal).",
    "longExplanation": "Frequently used with V-ing (\"carry on talking\") or \"with\" (\"carry on with your plan\"). Common across both British and global English.",
    "formation": "Subject + carry on (+ V-ing / with + Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Sorry for interrupting—please carry on with your story.",
        "translation": "Sorry for interrupting—please carry on with your story."
      },
      {
        "sentence": "After sipping some water, the host carried on answering questions.",
        "translation": "After sipping some water, the host carried on answering questions."
      }
    ]
  },
  {
    "id": "en_b1_45",
    "language": "en",
    "pattern": "carry out",
    "title": "carry out (Phrasal Verb)",
    "shortExplanation": "Actually perform and complete a planned task, experiment, promise, or instruction.",
    "longExplanation": "Separable with formal nouns like \"research\", \"survey\", \"test\", \"orders\", \"plan\". Much more natural in academic/work speech than \"do a research\".",
    "formation": "Subject + carry out + Plan/Task/Study",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Researchers carried out a large study on subtitle reading habits.",
        "translation": "Researchers carried out a large study on subtitle reading habits."
      },
      {
        "sentence": "The team carefully carried out every step of the checklist.",
        "translation": "The team carefully carried out every step of the checklist."
      }
    ]
  },
  {
    "id": "en_b1_46",
    "language": "en",
    "pattern": "catch up",
    "title": "catch up (Phrasal Verb)",
    "shortExplanation": "Reach the same level after falling behind, or chat with a friend to share recent news.",
    "longExplanation": "Pair with \"with\" before a person or backlog (\"catch up with work\") and \"on\" before missed tasks (\"catch up on sleep / episodes\").",
    "formation": "Subject + catch up (+ with + Person/Work)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Let's grab coffee soon and catch up properly!",
        "translation": "Let's grab coffee soon and catch up properly!"
      },
      {
        "sentence": "I spent Sunday afternoon catching up on unread emails.",
        "translation": "I spent Sunday afternoon catching up on unread emails."
      }
    ]
  },
  {
    "id": "en_b1_47",
    "language": "en",
    "pattern": "come across",
    "title": "come across (Phrasal Verb)",
    "shortExplanation": "Find someone or something unexpectedly by chance, or create a certain impression on others.",
    "longExplanation": "Inseparable: always \"come across a great phrase\" (never \"come a phrase across\"). Meaning 2 uses adjectives/\"as\": \"He comes across as friendly.\"",
    "formation": "Subject + come across + Noun / Adjective",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I came across a great idiom while watching a travel vlog.",
        "translation": "I came across a great idiom while watching a travel vlog."
      },
      {
        "sentence": "She comes across as very calm even under live pressure.",
        "translation": "She comes across as very calm even under live pressure."
      }
    ]
  },
  {
    "id": "en_b1_48",
    "language": "en",
    "pattern": "come up",
    "title": "come up (Phrasal Verb)",
    "shortExplanation": "Arise unexpectedly (problem/opportunity), get mentioned in talk, or approach (\"coming up next\").",
    "longExplanation": "Add \"with\" when inventing an idea or solution (\"come up with a plan\"). Without \"with\", it means arise/happen.",
    "formation": "Subject + come up (+ with + Idea)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Something urgent came up at work, so I have to leave early.",
        "translation": "Something urgent came up at work, so I have to leave early."
      },
      {
        "sentence": "Can you come up with two example sentences using this phrase?",
        "translation": "Can you come up with two example sentences using this phrase?"
      }
    ]
  },
  {
    "id": "en_b1_49",
    "language": "en",
    "pattern": "count on",
    "title": "count on (Phrasal Verb)",
    "shortExplanation": "Trust and rely completely on someone or something to support you or happen.",
    "longExplanation": "Inseparable. Same meaning as \"rely on\", slightly warmer and more conversational.",
    "formation": "Subject + count on + Noun / V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "You can always count on me if you get stuck on a tricky line.",
        "translation": "You can always count on me if you get stuck on a tricky line."
      },
      {
        "sentence": "Don't count on perfect weather for an outdoor picnic in April.",
        "translation": "Don't count on perfect weather for an outdoor picnic in April."
      }
    ]
  },
  {
    "id": "en_b1_50",
    "language": "en",
    "pattern": "cut down",
    "title": "cut down (Phrasal Verb)",
    "shortExplanation": "Reduce the amount, frequency, or cost of something (such as sugar, screen time, expenses).",
    "longExplanation": "Add \"on\" before the item being reduced when intransitive (\"cut down on caffeine\"), or omit \"on\" when direct object (\"cut expenses down\").",
    "formation": "Subject + cut down (+ on + Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I'm trying to cut down on late-night scrolling before bed.",
        "translation": "I'm trying to cut down on late-night scrolling before bed."
      },
      {
        "sentence": "Turning off autoplay helps cut down wasted screen time.",
        "translation": "Turning off autoplay helps cut down wasted screen time."
      }
    ]
  },
  {
    "id": "en_b1_51",
    "language": "en",
    "pattern": "cut off",
    "title": "cut off (Phrasal Verb)",
    "shortExplanation": "Interrupt someone speaking, disconnect power/supply, or isolate a place/person.",
    "longExplanation": "Separable: \"Don't cut me off mid-sentence!\" Also common passively: \"The town was cut off by floods.\"",
    "formation": "Subject + cut off + Noun / cut + Noun + off",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Sorry, my mic cut off for five seconds—did you hear that?",
        "translation": "Sorry, my mic cut off for five seconds—did you hear that?"
      },
      {
        "sentence": "Please don't cut her off before she finishes her thought.",
        "translation": "Please don't cut her off before she finishes her thought."
      }
    ]
  },
  {
    "id": "en_b1_52",
    "language": "en",
    "pattern": "deal with",
    "title": "deal with (Phrasal Verb)",
    "shortExplanation": "Handle a problem, talk/work with a client, or be about a topic (article/video).",
    "longExplanation": "Inseparable. Works cleanly both for practical problem-solving (\"deal with stress\") and describing content (\"this chapter deals with tone\").",
    "formation": "Subject + deal with + Noun",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "How do you deal with burnout when studying every day?",
        "translation": "How do you deal with burnout when studying every day?"
      },
      {
        "sentence": "The second half of the episode deals with polite apologies.",
        "translation": "The second half of the episode deals with polite apologies."
      }
    ]
  },
  {
    "id": "en_b1_53",
    "language": "en",
    "pattern": "end up",
    "title": "end up (Phrasal Verb)",
    "shortExplanation": "Finally reach an unexpected outcome, situation, or destination after a chain of events.",
    "longExplanation": "Never put a to-infinitive after \"end up\"! Follow it with V-ing, a place phrase, \"with + noun\", or an adjective.",
    "formation": "Subject + end up + V-ing / Place / Adjective",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "We missed our stop and ended up walking twenty minutes home.",
        "translation": "We missed our stop and ended up walking twenty minutes home."
      },
      {
        "sentence": "He only meant to watch one clip, yet ended up studying for an hour.",
        "translation": "He only meant to watch one clip, yet ended up studying for an hour."
      }
    ]
  },
  {
    "id": "en_b1_54",
    "language": "en",
    "pattern": "figure out",
    "title": "figure out (Phrasal Verb)",
    "shortExplanation": "Understand or solve something tricky after thinking about it carefully.",
    "longExplanation": "Separable (\"figure it out\"). Much more natural in everyday American and global English than \"comprehend\".",
    "formation": "Subject + figure out + Noun/Clause / figure + Noun + out",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Give me five minutes—I'll figure out why the audio isn't syncing.",
        "translation": "Give me five minutes—I'll figure out why the audio isn't syncing."
      },
      {
        "sentence": "Did you finally figure out what that idiom meant in context?",
        "translation": "Did you finally figure out what that idiom meant in context?"
      }
    ]
  },
  {
    "id": "en_b1_55",
    "language": "en",
    "pattern": "fit in",
    "title": "fit in (Phrasal Verb)",
    "shortExplanation": "Feel accepted as part of a group, or find space/time in a tight schedule.",
    "longExplanation": "Also separable when making room for something (\"Can we fit one quick review session in?\").",
    "formation": "Subject + fit in (+ with + Group/Schedule)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Even ten focused minutes can fit in easily during a lunch break.",
        "translation": "Even ten focused minutes can fit in easily during a lunch break."
      },
      {
        "sentence": "She quickly fit in with the new teammates at work.",
        "translation": "She quickly fit in with the new teammates at work."
      }
    ]
  },
  {
    "id": "en_b1_56",
    "language": "en",
    "pattern": "follow up",
    "title": "follow up (Phrasal Verb)",
    "shortExplanation": "Take a second step later to check progress, confirm details, or investigate further.",
    "longExplanation": "Note noun/adj counterpart \"a follow-up email\" (hyphenated) vs two-word phrasal verb \"follow up on it\".",
    "formation": "Subject + follow up (+ on + Noun / with + Person)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I'll follow up tomorrow morning if the team hasn't replied.",
        "translation": "I'll follow up tomorrow morning if the team hasn't replied."
      },
      {
        "sentence": "She followed up the lecture with five practical drills.",
        "translation": "She followed up the lecture with five practical drills."
      }
    ]
  },
  {
    "id": "en_b1_57",
    "language": "en",
    "pattern": "get away",
    "title": "get away (Phrasal Verb)",
    "shortExplanation": "Escape from somewhere, take a short holiday, or avoid punishment (\"get away with\").",
    "longExplanation": "Notice the three-word upgrade \"get away with + something\" (= do something wrong and escape blame).",
    "formation": "Subject + get away (+ from + Place / with + Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "We're hoping to get away to the coast for a quiet weekend.",
        "translation": "We're hoping to get away to the coast for a quiet weekend."
      },
      {
        "sentence": "You won't get away with skipping your reviews forever!",
        "translation": "You won't get away with skipping your reviews forever!"
      }
    ]
  },
  {
    "id": "en_b1_58",
    "language": "en",
    "pattern": "get back",
    "title": "get back (Phrasal Verb)",
    "shortExplanation": "Return home/to a place, reply to someone later (\"get back to you\"), or recover something lost.",
    "longExplanation": "\"I'll get back to you\" is one of the most polite, natural phrases in English messages and calls (= I'll check and reply).",
    "formation": "Subject + get back (+ to + Place/Person)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Let me double-check the schedule and get back to you tonight.",
        "translation": "Let me double-check the schedule and get back to you tonight."
      },
      {
        "sentence": "What time did you finally get back home last night?",
        "translation": "What time did you finally get back home last night?"
      }
    ]
  },
  {
    "id": "en_b1_59",
    "language": "en",
    "pattern": "get over",
    "title": "get over (Phrasal Verb)",
    "shortExplanation": "Recover emotionally or physically from an illness, breakup, disappointment, or shock.",
    "longExplanation": "Inseparable: always \"get over it / the flu / the shock\". Also heard as disbelief: \"I can't get over how clear that was!\"",
    "formation": "Subject + get over + Illness/Setback/Surprise",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "It took him two weeks to get over a stubborn summer cold.",
        "translation": "It took him two weeks to get over a stubborn summer cold."
      },
      {
        "sentence": "I still can't get over how much your pronunciation improved!",
        "translation": "I still can't get over how much your pronunciation improved!"
      }
    ]
  },
  {
    "id": "en_b1_60",
    "language": "en",
    "pattern": "get through",
    "title": "get through (Phrasal Verb)",
    "shortExplanation": "Finish a tough task/period, make phone contact, or make someone truly understand you (\"get through to\").",
    "longExplanation": "Great flexibility: \"get through a tough chapter\", \"get through to customer support\", or \"get through to someone emotionally\".",
    "formation": "Subject + get through (+ to + Person / Exam/Task)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Listening to short podcasts helped me get through long commutes.",
        "translation": "Listening to short podcasts helped me get through long commutes."
      },
      {
        "sentence": "I tried calling twice, but couldn't get through to the front desk.",
        "translation": "I tried calling twice, but couldn't get through to the front desk."
      }
    ]
  },
  {
    "id": "en_b1_61",
    "language": "en",
    "pattern": "hand in",
    "title": "hand in (Phrasal Verb)",
    "shortExplanation": "Submit completed homework, an application, a form, or a resignation notice to an authority.",
    "longExplanation": "Separable: \"hand your essay in before five\". Synonym of \"turn in\" or \"submit\".",
    "formation": "Subject + hand in + Homework/Report/Resignation",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Make sure you hand in your assignment before Friday midnight.",
        "translation": "Make sure you hand in your assignment before Friday midnight."
      },
      {
        "sentence": "He decided to hand in his notice after finding a remote role.",
        "translation": "He decided to hand in his notice after finding a remote role."
      }
    ]
  },
  {
    "id": "en_b1_62",
    "language": "en",
    "pattern": "hang on",
    "title": "hang on (Phrasal Verb)",
    "shortExplanation": "Casual spoken way to ask someone to pause/wait briefly, or cling tightly to something.",
    "longExplanation": "Friendly, informal twin of \"hold on\". Often starts spontaneous reactions: \"Hang on—what did she just say?\"",
    "formation": "Hang on (+ to + Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Hang on, let me replay that line at slower speed!",
        "translation": "Hang on, let me replay that line at slower speed!"
      },
      {
        "sentence": "Hang on tight while the boat crosses those bigger waves.",
        "translation": "Hang on tight while the boat crosses those bigger waves."
      }
    ]
  },
  {
    "id": "en_b1_63",
    "language": "en",
    "pattern": "look back",
    "title": "look back (Phrasal Verb)",
    "shortExplanation": "Think back about memories, experiences, or lessons from the past.",
    "longExplanation": "When mentioning the specific memory, add \"on\" (or \"at\"): \"Looking back on my first trip...\".",
    "formation": "Subject + look back (+ on + Past Event)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "You'll look back on these early study sessions and smile.",
        "translation": "You'll look back on these early study sessions and smile."
      },
      {
        "sentence": "Looking back, skipping breaks actually slowed my progress down.",
        "translation": "Looking back, skipping breaks actually slowed my progress down."
      }
    ]
  },
  {
    "id": "en_b1_64",
    "language": "en",
    "pattern": "make up",
    "title": "make up (Phrasal Verb)",
    "shortExplanation": "Invent an excuse/story, reconcile after an argument, form part of a whole, or compensate for missed work.",
    "longExplanation": "Four high-value senses: \"make up a story\" (invent), \"make up with a friend\" (forgive), \"make up 30%\" (constitute), and \"make up for lost time\" (compensate).",
    "formation": "Subject + make up (+ Story/Mind/Group)  |  make up with",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Please don't make up an excuse—just tell me what happened.",
        "translation": "Please don't make up an excuse—just tell me what happened."
      },
      {
        "sentence": "Listening makes up nearly half of my daily study routine.",
        "translation": "Listening makes up nearly half of my daily study routine."
      }
    ]
  },
  {
    "id": "en_b1_65",
    "language": "en",
    "pattern": "move on",
    "title": "move on (Phrasal Verb)",
    "shortExplanation": "Leave a finished topic/phase behind and advance to the next one, or recover emotionally.",
    "longExplanation": "Teachers, podcast hosts, and creators say \"Let's move on to...\" constantly as a clean section transition.",
    "formation": "Subject + move on (+ to + Next Topic)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Once you master these vowels, we'll move on to natural rhythm.",
        "translation": "Once you master these vowels, we'll move on to natural rhythm."
      },
      {
        "sentence": "It hurts at first, yet eventually everyone has to move on.",
        "translation": "It hurts at first, yet eventually everyone has to move on."
      }
    ]
  },
  {
    "id": "en_b1_66",
    "language": "en",
    "pattern": "open up",
    "title": "open up (Phrasal Verb)",
    "shortExplanation": "Speak honestly about private feelings, unlock a new opportunity, or physically unlock a door/shop.",
    "longExplanation": "Can be intransitive (\"He finally opened up about his worries\") or separable (\"Reading opened up new worlds\").",
    "formation": "Subject + open up (+ about + Topic)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Learning another language opens up friendships you never imagined.",
        "translation": "Learning another language opens up friendships you never imagined."
      },
      {
        "sentence": "He rarely opens up about his childhood even to close friends.",
        "translation": "He rarely opens up about his childhood even to close friends."
      }
    ]
  },
  {
    "id": "en_b1_67",
    "language": "en",
    "pattern": "point out",
    "title": "point out (Phrasal Verb)",
    "shortExplanation": "Draw attention to an important fact, detail, or mistake someone might have missed.",
    "longExplanation": "Separable with short noun objects (\"point that out\"), and keeps \"point out\" together before a longer \"that\" clause.",
    "formation": "Subject + point out + Noun / that-Clause",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Thanks for pointing out that subtle typo in the caption.",
        "translation": "Thanks for pointing out that subtle typo in the caption."
      },
      {
        "sentence": "Experts point out that short daily review beats weekend cramming.",
        "translation": "Experts point out that short daily review beats weekend cramming."
      }
    ]
  },
  {
    "id": "en_b1_68",
    "language": "en",
    "pattern": "put off",
    "title": "put off (Phrasal Verb)",
    "shortExplanation": "Delay or postpone an event/task to a later time, or make someone lose interest/enthusiasm.",
    "longExplanation": "GRAMMAR RULE: Always follow \"put off\" with a NOUN or V-ing (\"put off replying\"), NEVER \"to + Verb\"!",
    "formation": "Subject + put off + Noun / V-ing",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Stop putting off that tricky grammar lesson—start with five minutes.",
        "translation": "Stop putting off that tricky grammar lesson—start with five minutes."
      },
      {
        "sentence": "Don't let long words put you off watching native documentaries.",
        "translation": "Don't let long words put you off watching native documentaries."
      }
    ]
  },
  {
    "id": "en_b1_69",
    "language": "en",
    "pattern": "run into",
    "title": "run into (Phrasal Verb)",
    "shortExplanation": "Meet a friend completely by surprise, or unexpectedly face a problem or obstacle.",
    "longExplanation": "Inseparable. Twin everyday contexts: bumping into a colleague on the street, or running into an unexpected bug/trouble.",
    "formation": "Subject + run into + Person/Problem",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "I ran into my former teacher at the neighborhood bookstore.",
        "translation": "I ran into my former teacher at the neighborhood bookstore."
      },
      {
        "sentence": "Let me know if you run into any trouble downloading the offline pack.",
        "translation": "Let me know if you run into any trouble downloading the offline pack."
      }
    ]
  },
  {
    "id": "en_b1_70",
    "language": "en",
    "pattern": "run out",
    "title": "run out (Phrasal Verb)",
    "shortExplanation": "Use up all of something so none remains, or expire (time/ticket/patience).",
    "longExplanation": "Use \"of\" when naming what is finished (\"We ran out of coffee\"), and no \"of\" when the resource itself is the subject (\"Time is running out\").",
    "formation": "Subject + run out (+ of + Resource)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "We're running out of time—let's summarize the last rule.",
        "translation": "We're running out of time—let's summarize the last rule."
      },
      {
        "sentence": "My notebook ran out of blank pages halfway through the season.",
        "translation": "My notebook ran out of blank pages halfway through the season."
      }
    ]
  },
  {
    "id": "en_b1_71",
    "language": "en",
    "pattern": "work out",
    "title": "work out (Phrasal Verb)",
    "shortExplanation": "Exercise physically, find an answer/calculation, or end successfully (\"everything worked out\").",
    "longExplanation": "Super versatile: exercise at the gym, solve a budget/puzzle, or turn out well in the end.",
    "formation": "Subject + work out (+ Noun)",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Even a twenty-minute walk counts as working out after work.",
        "translation": "Even a twenty-minute walk counts as working out after work."
      },
      {
        "sentence": "It looked stressful at first, yet everything worked out nicely.",
        "translation": "It looked stressful at first, yet everything worked out nicely."
      }
    ]
  },
  {
    "id": "en_b1_72",
    "language": "en",
    "pattern": "sort out",
    "title": "sort out (Phrasal Verb)",
    "shortExplanation": "Organize messy items into order, or fix a misunderstanding/logistics issue.",
    "longExplanation": "Separable (\"sort it out\"). Very frequent in British and Australian English as well as everyday global usage.",
    "formation": "Subject + sort out + Mess/Problem",
    "level": "CEFR B1",
    "examples": [
      {
        "sentence": "Let's sort out the Wi-Fi issue before the call begins.",
        "translation": "Let's sort out the Wi-Fi issue before the call begins."
      },
      {
        "sentence": "She sorted out her vocabulary tags by difficulty level.",
        "translation": "She sorted out her vocabulary tags by difficulty level."
      }
    ]
  },
  {
    "id": "en_b2_37",
    "language": "en",
    "pattern": "account for",
    "title": "account for (Phrasal Verb)",
    "shortExplanation": "Explain the reason behind something, or form a specific proportion of a total.",
    "longExplanation": "Inseparable. Very common in news, data analysis, and documentaries (\"exports account for 40%\" or \"how do you account for this shift?\").",
    "formation": "Subject + account for + Noun",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Video clips account for over seventy percent of mobile traffic.",
        "translation": "Over seventy percent of mobile traffic comes from video clips."
      },
      {
        "sentence": "How do you account for this sudden jump in test scores?",
        "translation": "What explanation do you have for this abrupt improvement in scores?"
      }
    ]
  },
  {
    "id": "en_b2_38",
    "language": "en",
    "pattern": "add up",
    "title": "add up (Phrasal Verb)",
    "shortExplanation": "Gradually reach a large total, calculate a sum, or make logical sense together (\"something doesn't add up\").",
    "longExplanation": "When meaning \"make sense\", \"add up\" is almost always negative or in a question (\"His story just doesn't add up\").",
    "formation": "Subject + add up (+ Noun)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Ten minutes a day doesn't sound huge, yet those hours soon add up.",
        "translation": "Small daily blocks of ten minutes accumulate into many hours over time."
      },
      {
        "sentence": "Check the timeline again—something about his alibi doesn't add up.",
        "translation": "Review the timeline because his excuse lacks logical consistency."
      }
    ]
  },
  {
    "id": "en_b2_39",
    "language": "en",
    "pattern": "ask out",
    "title": "ask out (Phrasal Verb)",
    "shortExplanation": "Invite someone on a date to a café, dinner, or movie.",
    "longExplanation": "Nearly always puts the person between \"ask\" and \"out\" (\"He finally asked her out\").",
    "formation": "Subject + ask + Person + out",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "He was nervous for weeks before finally asking her out for coffee.",
        "translation": "After weeks of hesitation, he invited her on a coffee date."
      },
      {
        "sentence": "Has anyone ever asked you out right after a language exchange?",
        "translation": "Did someone invite you on a date following a language meetup?"
      }
    ]
  },
  {
    "id": "en_b2_40",
    "language": "en",
    "pattern": "back up",
    "title": "back up (Phrasal Verb)",
    "shortExplanation": "Save a safety copy of files, support a claim with evidence, or reverse a car.",
    "longExplanation": "Note noun/adj \"a backup\" (one word) vs phrasal verb \"back up\" (two words). Separable (\"back your claim up\").",
    "formation": "Subject + back up (+ Data/Claim/Car)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Always back up your study deck before switching devices.",
        "translation": "Save an extra copy of your study cards prior to changing devices."
      },
      {
        "sentence": "She backed up her argument with three clear examples from the text.",
        "translation": "Her point was supported by three concrete examples in the reading."
      }
    ]
  },
  {
    "id": "en_b2_41",
    "language": "en",
    "pattern": "back down",
    "title": "back down (Phrasal Verb)",
    "shortExplanation": "Stop defending a demand or position when faced with strong pressure or resistance.",
    "longExplanation": "Intransitive: NEVER takes a direct object (say \"refused to back down\", NOT \"back down it\").",
    "formation": "Subject + back down (+ from + Stand)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Even when critics pushed hard, the director wouldn't back down.",
        "translation": "The director held firm despite heavy criticism."
      },
      {
        "sentence": "Neither side seemed willing to back down during the long debate.",
        "translation": "Both parties stood their ground throughout the debate."
      }
    ]
  },
  {
    "id": "en_b2_42",
    "language": "en",
    "pattern": "break through",
    "title": "break through (Phrasal Verb)",
    "shortExplanation": "Force a way past a physical wall or overcome a stubborn mental/skill plateau.",
    "longExplanation": "Also forms noun \"a breakthrough\" (= major discovery or sudden progress after feeling stuck).",
    "formation": "Subject + break through (+ Barrier)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Consistent daily listening helps you break through the intermediate plateau.",
        "translation": "Daily listening lets you push past getting stuck at intermediate level."
      },
      {
        "sentence": "Sunlight finally broke through the thick morning fog.",
        "translation": "The sun pierced past the dense morning mist at last."
      }
    ]
  },
  {
    "id": "en_b2_43",
    "language": "en",
    "pattern": "bring about",
    "title": "bring about (Phrasal Verb)",
    "shortExplanation": "Cause an important change, reform, or outcome to happen.",
    "longExplanation": "Usually pairs with abstract results like \"change\", \"reform\", \"recovery\", \"peace\". Formal alternative to \"cause\".",
    "formation": "Subject + bring about + Change/Result",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Subtitled media has brought about a huge shift in self-study habits.",
        "translation": "Media with subtitles caused a major change in how people study alone."
      },
      {
        "sentence": "What brought about such a dramatic turnaround in team morale?",
        "translation": "What caused team morale to improve so sharply?"
      }
    ]
  },
  {
    "id": "en_b2_44",
    "language": "en",
    "pattern": "come about",
    "title": "come about (Phrasal Verb)",
    "shortExplanation": "Happen or start to exist—often asked when wondering how an unexpected situation started.",
    "longExplanation": "Strictly intransitive (NEVER passive: NEVER say \"was come about\"). Frequent with \"How did that come about?\"",
    "formation": "Subject + come about",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "How did the idea for dual-language captions first come about?",
        "translation": "How did the concept of bilingual captions originate?"
      },
      {
        "sentence": "Several welcome improvements came about after listener feedback.",
        "translation": "Several helpful upgrades happened as a result of user feedback."
      }
    ]
  },
  {
    "id": "en_b2_45",
    "language": "en",
    "pattern": "do without",
    "title": "do without (Phrasal Verb)",
    "shortExplanation": "Manage comfortably—or cope—when you do not have something you normally use.",
    "longExplanation": "Also heard humorously or firmly in \"I could do without that noise!\" (= that really annoys me).",
    "formation": "Subject + do without + Noun",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Offline learners can still review smoothly—no Wi-Fi? They'll do without.",
        "translation": "Offline learners manage fine even without a Wi-Fi connection."
      },
      {
        "sentence": "Honest feedback helps, though I could do without rude comments.",
        "translation": "Helpful feedback is great, whereas rude remarks are unwelcome."
      }
    ]
  },
  {
    "id": "en_b2_46",
    "language": "en",
    "pattern": "draw on",
    "title": "draw on (Phrasal Verb)",
    "shortExplanation": "Use a reserve of experience, knowledge, research, or money when tackling a task.",
    "longExplanation": "Inseparable. Intellectual/professional tone common in interviews and essays.",
    "formation": "Subject + draw on + Experience/Data/Savings",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Great translators draw on deep cultural intuition as well as grammar.",
        "translation": "Skilled translators rely on cultural insight alongside grammar rules."
      },
      {
        "sentence": "The series draws on authentic street interviews from five cities.",
        "translation": "The show makes use of real street interviews recorded across five cities."
      }
    ]
  },
  {
    "id": "en_b2_47",
    "language": "en",
    "pattern": "draw up",
    "title": "draw up (Phrasal Verb)",
    "shortExplanation": "Prepare and write out an official plan, list, schedule, or legal contract.",
    "longExplanation": "Separable (\"draw a shortlist up\"). Usually implies thoughtful drafting rather than casual scribbling.",
    "formation": "Subject + draw up + Contract/List/Plan",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Let's draw up a realistic four-week listening plan together.",
        "translation": "Let's draft a practical four-week schedule for listening practice."
      },
      {
        "sentence": "Their legal team drew up a clear open-source license agreement.",
        "translation": "Their lawyers drafted an unambiguous open-source licensing document."
      }
    ]
  },
  {
    "id": "en_b2_48",
    "language": "en",
    "pattern": "enter into",
    "title": "enter into (Phrasal Verb)",
    "shortExplanation": "Start an official agreement/contract, begin serious talks, or become a factor in a decision.",
    "longExplanation": "Also very common negatively: \"I don't have time to enter into every minor detail.\"",
    "formation": "Subject + enter into + Agreement/Discussion/Detail",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Both studios entered into a co-production partnership last spring.",
        "translation": "The two studios signed a joint production agreement in spring."
      },
      {
        "sentence": "Money didn't even enter into her decision to volunteer abroad.",
        "translation": "Financial reasons played no part in her choice to volunteer."
      }
    ]
  },
  {
    "id": "en_b2_49",
    "language": "en",
    "pattern": "factor in",
    "title": "factor in (Phrasal Verb)",
    "shortExplanation": "Include an extra cost, delay, or variable when calculating or planning accurately.",
    "longExplanation": "Separable (\"Don't forget to factor inflation in\"). Great everyday business/planning vocabulary.",
    "formation": "Subject + factor in + Variable / factor + Noun + in",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Did you factor in travel time when picking the morning train?",
        "translation": "Did your plan account for getting to the station on time?"
      },
      {
        "sentence": "Always factor in small daily distractions so goals stay realistic.",
        "translation": "Keep daily interruptions in mind when setting realistic goals."
      }
    ]
  },
  {
    "id": "en_b2_50",
    "language": "en",
    "pattern": "give in",
    "title": "give in (Phrasal Verb)",
    "shortExplanation": "Stop resisting and finally agree or surrender to pressure, persuasion, or temptation.",
    "longExplanation": "Contrast carefully: \"give UP\" = stop trying a goal/habit; \"give IN\" = yield to pressure or someone's insistence.",
    "formation": "Subject + give in (+ to + Pressure/Temptation)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "After ten minutes of begging, I gave in and shared my fries.",
        "translation": "Unable to resist the pleading, I eventually shared my fries."
      },
      {
        "sentence": "Don't give in to impatience—natural fluency takes steady input.",
        "translation": "Resist feeling impatient because true fluency grows through steady exposure."
      }
    ]
  },
  {
    "id": "en_b2_51",
    "language": "en",
    "pattern": "go through",
    "title": "go through (Phrasal Verb)",
    "shortExplanation": "Experience a difficult event, examine/review items carefully, or complete an official procedure.",
    "longExplanation": "Inseparable. Used constantly by teachers/reviewers (\"Let's go through today's sentences together\").",
    "formation": "Subject + go through + Hardship/Process/Notes",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Let's go through the tricky idioms line by line together.",
        "translation": "We will inspect each challenging idiom carefully line by line."
      },
      {
        "sentence": "Everyone goes through a silent phase before speaking feels smooth.",
        "translation": "Every learner experiences a quiet stage prior to speaking smoothly."
      }
    ]
  },
  {
    "id": "en_b2_52",
    "language": "en",
    "pattern": "hand over",
    "title": "hand over (Phrasal Verb)",
    "shortExplanation": "Give an object, key, role, or responsibility directly into someone else's control.",
    "longExplanation": "Separable (\"hand it over\"). Covers both physical items (keys/bag) and leadership transitions.",
    "formation": "Subject + hand over + Item/Control (+ to + Person)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "After training the new host, she happily handed over the mic.",
        "translation": "Once the new presenter was ready, she passed on hosting duties."
      },
      {
        "sentence": "Please hand over your boarding pass to the gate attendant.",
        "translation": "Give your boarding pass directly to the staff member at the gate."
      }
    ]
  },
  {
    "id": "en_b2_53",
    "language": "en",
    "pattern": "lay down",
    "title": "lay down (Phrasal Verb)",
    "shortExplanation": "Establish strict rules or official guidelines, or put tools/weapons down to stop.",
    "longExplanation": "Separable in literal sense; keeps together with formal rules (\"lay down strict guidelines\").",
    "formation": "Subject + lay down + Rules/Principles/Tool",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The club laid down simple rules so beginners felt safe speaking.",
        "translation": "Club organizers set clear guidelines to help newcomers speak comfortably."
      },
      {
        "sentence": "Don't confuse \"lie down\" (rest) with \"lay down\" (set rules or objects down).",
        "translation": "Remember the difference between resting (lie down) and placing/setting (lay down)."
      }
    ]
  },
  {
    "id": "en_b2_54",
    "language": "en",
    "pattern": "phase in",
    "title": "phase in (Phrasal Verb)",
    "shortExplanation": "Introduce a new system, rule, or curriculum gradually in carefully planned stages.",
    "longExplanation": "Opposite of \"phase out\" (gradually remove). Frequent in tech rollouts, city transit, and policy updates.",
    "formation": "Subject + phase in + Policy/System",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "The school will phase in spoken exams over three semesters.",
        "translation": "Oral assessments will be rolled out gradually across three terms."
      },
      {
        "sentence": "Electric buses are being phased in across all downtown routes.",
        "translation": "City routes are switching step by step to electric buses."
      }
    ]
  },
  {
    "id": "en_b2_55",
    "language": "en",
    "pattern": "put up",
    "title": "put up (Phrasal Verb)",
    "shortExplanation": "Host someone overnight, hang a sign/poster, raise a price/hand, or tolerate annoyance (\"put up with\").",
    "longExplanation": "Notice the crucial three-word extension \"put up with + X\" = tolerate something unpleasant patiently.",
    "formation": "Subject + put up (+ with + Annoyance / Friend / Sign)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Can you put your cousin up for two nights this weekend?",
        "translation": "Could your cousin stay as an overnight guest for two nights?"
      },
      {
        "sentence": "I refuse to put up with pop-up ads interrupting every sentence.",
        "translation": "I won't tolerate constant pop-ups breaking up every line."
      }
    ]
  },
  {
    "id": "en_b2_56",
    "language": "en",
    "pattern": "rule out",
    "title": "rule out (Phrasal Verb)",
    "shortExplanation": "Decide officially or logically that an option, cause, or suspect is impossible.",
    "longExplanation": "Separable (\"Don't rule it out yet!\"). Frequently appears in news, detective shows, and medical or strategic talks.",
    "formation": "Subject + rule out + Possibility/Option",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Doctors ran two tests to rule out a seasonal allergy.",
        "translation": "Physicians ordered two tests to eliminate allergy as the cause."
      },
      {
        "sentence": "Don't rule out immersion clips just because speakers talk naturally.",
        "translation": "Avoid dismissing native clips merely due to natural speech pace."
      }
    ]
  },
  {
    "id": "en_b2_57",
    "language": "en",
    "pattern": "set out",
    "title": "set out (Phrasal Verb)",
    "shortExplanation": "Begin a journey, start with a clear goal (\"set out to explain\"), or arrange facts/items clearly.",
    "longExplanation": "Use \"set out to + Base Verb\" to describe what someone originally intended to accomplish.",
    "formation": "Subject + set out (+ to + Verb / on + Journey)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "They set out early at dawn to beat the holiday highway traffic.",
        "translation": "They left at sunrise hoping to avoid holiday traffic."
      },
      {
        "sentence": "The guide sets out three daily habits for building listening stamina.",
        "translation": "The guide lays out three clear daily habits to improve stamina."
      }
    ]
  },
  {
    "id": "en_b2_58",
    "language": "en",
    "pattern": "settle down",
    "title": "settle down (Phrasal Verb)",
    "shortExplanation": "Become calmer/quieter, get comfortable in a chair, or establish a steady adult home/life.",
    "longExplanation": "Usually intransitive; teachers tell noisy classes \"Okay, settle down now\", and vloggers talk about settling down in a city.",
    "formation": "Subject + settle down",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Once the café music softened, everyone settled down to study.",
        "translation": "After the background music quieted, people focused calmly on studying."
      },
      {
        "sentence": "After working in four countries, he decided to settle down in Osaka.",
        "translation": "Having lived in four countries, he chose Osaka as his long-term home."
      }
    ]
  },
  {
    "id": "en_b2_59",
    "language": "en",
    "pattern": "show up",
    "title": "show up (Phrasal Verb)",
    "shortExplanation": "Arrive at a place (especially late or unexpectedly), or make hidden flaws visible.",
    "longExplanation": "Everyday twin of \"turn up\" (= arrive). Also used figuratively when small errors \"show up clearly on camera\".",
    "formation": "Subject + show up (+ late/early)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Only half the study group showed up because of the heavy rain.",
        "translation": "Just half of the group arrived due to the downpour."
      },
      {
        "sentence": "He apologized after showing up twenty minutes late for rehearsal.",
        "translation": "He said sorry for arriving twenty minutes behind schedule."
      }
    ]
  },
  {
    "id": "en_b2_60",
    "language": "en",
    "pattern": "stand for",
    "title": "stand for (Phrasal Verb)",
    "shortExplanation": "Be an abbreviation for words, represent core values, or tolerate (usually negative: \"won't stand for\").",
    "longExplanation": "Inseparable. Every learner needs \"What does VIP stand for?\" plus \"What values does this brand stand for?\"",
    "formation": "Subject + stand for + Meaning/Values",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "What does SRS stand for in memory-review apps?",
        "translation": "Which full phrase do the letters SRS represent in study apps?"
      },
      {
        "sentence": "Good mentors stand for patience rather than rushing perfection.",
        "translation": "Great teachers represent patience instead of demanding instant perfection."
      }
    ]
  },
  {
    "id": "en_b2_61",
    "language": "en",
    "pattern": "take on",
    "title": "take on (Phrasal Verb)",
    "shortExplanation": "Accept new work or responsibility, employ staff, develop a new quality, or compete against someone.",
    "longExplanation": "Separable with work/staff/rivals (\"take too much on\"). Frequent when warning against overcommitting.",
    "formation": "Subject + take on + Work/Role/Challenger",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "Don't take on five hard courses in the exact same month.",
        "translation": "Avoid accepting too many demanding classes simultaneously."
      },
      {
        "sentence": "Even a routine clip takes on fresh nuance when you catch the tone.",
        "translation": "Ordinary clips reveal richer meaning once you notice speaker tone."
      }
    ]
  },
  {
    "id": "en_b2_62",
    "language": "en",
    "pattern": "take over",
    "title": "take over (Phrasal Verb)",
    "shortExplanation": "Assume control, leadership, or responsibility of a task, role, or company from someone else.",
    "longExplanation": "Works with or without an object (\"Can you take over driving?\" / \"A new editor took over last week\").",
    "formation": "Subject + take over (+ from + Person / Company/Role)",
    "level": "CEFR B2",
    "examples": [
      {
        "sentence": "My sister took over driving for the last two hours of the trip.",
        "translation": "My sister assumed driving duties for the final two hours."
      },
      {
        "sentence": "Feel free to step out—I'll take over moderating the chat.",
        "translation": "You can leave now since I'll handle chat moderation from here."
      }
    ]
  },
  {
    "id": "en_a2_48",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "gonna",
    "title": "gonna — Informal 'going to' (Future Plans)",
    "shortExplanation": "Everyday spoken contraction of 'going to' before a base verb for plans and predictions.",
    "longExplanation": "In natural spoken English, 'going to + Verb' is frequently pronounced and transcribed as 'gonna + Verb' (e.g. 'I'm gonna call him'). Never use 'gonna' before a place noun ('I'm going to school', never 'gonna school') or in formal writing.",
    "formation": "Subject + am / is / are + gonna + Base Verb",
    "examples": [
      {
        "sentence": "I'm gonna grab some coffee before the meeting.",
        "translation": "I am going to get some coffee before the meeting."
      },
      {
        "sentence": "It's gonna rain if those clouds keep coming.",
        "translation": "It is going to rain if those clouds keep coming."
      }
    ]
  },
  {
    "id": "en_a2_49",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "wanna",
    "title": "wanna — Informal 'want to' (Desire)",
    "shortExplanation": "Everyday spoken contraction of 'want to' (or 'want a') used in casual conversation.",
    "longExplanation": "'Wanna' replaces 'want to' with I, you, we, they, or after auxiliaries ('Do you wanna come?'). It is not used for third-person singular 'wants to' (keep 'He wants to go') or in formal writing.",
    "formation": "I / You / We / They + wanna + Base Verb",
    "examples": [
      {
        "sentence": "Do you wanna watch a movie tonight?",
        "translation": "Do you want to watch a movie tonight?"
      },
      {
        "sentence": "I don't wanna miss the last train.",
        "translation": "I do not want to miss the last train."
      }
    ]
  },
  {
    "id": "en_a2_50",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "gotta",
    "title": "gotta — Informal 'have got to' (Need / Must)",
    "shortExplanation": "Casual spoken contraction of '(have) got to', meaning 'have to' or 'must'.",
    "longExplanation": "Common in everyday speech to express urgency or necessity ('I gotta go', 'You've gotta see this'). In rapid speech, the auxiliary 'have/has' is often dropped before 'gotta'.",
    "formation": "Subject (+ 've / 's) + gotta + Base Verb",
    "examples": [
      {
        "sentence": "Sorry, I gotta run or I'll be late.",
        "translation": "Sorry, I have to leave now or I will be late."
      },
      {
        "sentence": "You've gotta try this noodle soup.",
        "translation": "You really must try this noodle soup."
      }
    ]
  },
  {
    "id": "en_a2_51",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "turn off",
    "title": "turn off (Phrasal Verb)",
    "shortExplanation": "Stop a machine, light, or water flow; informally, make someone lose interest.",
    "longExplanation": "Separable phrasal verb: you can say 'turn off the light' or 'turn the light off' (pronouns must go in the middle: 'turn it off').",
    "formation": "Subject + turn off + Device  |  turn + Device + off",
    "examples": [
      {
        "sentence": "Please turn off the lights before leaving.",
        "translation": "Please switch the lights off before you leave."
      },
      {
        "sentence": "Could you turn it off for a minute?",
        "translation": "Could you shut it off for a minute?"
      }
    ]
  },
  {
    "id": "en_a2_52",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "turn up",
    "title": "turn up (Phrasal Verb)",
    "shortExplanation": "Increase volume/heat, arrive unexpectedly, or be found after being lost.",
    "longExplanation": "Separable when increasing volume/heat ('turn the music up'). Inseparable when meaning 'arrive' or 'reappear' ('My keys finally turned up').",
    "formation": "Subject + turn (+ Noun) + up",
    "examples": [
      {
        "sentence": "Can you turn up the volume a bit?",
        "translation": "Can you make the sound a little louder?"
      },
      {
        "sentence": "He turned up twenty minutes late.",
        "translation": "He arrived twenty minutes late."
      }
    ]
  },
  {
    "id": "en_a2_53",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "turn down",
    "title": "turn down (Phrasal Verb)",
    "shortExplanation": "Lower volume/heat, or politely refuse an offer, invitation, or request.",
    "longExplanation": "Separable in both senses: 'turn down the offer' / 'turn it down'. Very common in workplace and everyday dialogue.",
    "formation": "Subject + turn down + Offer/Volume  |  turn + Noun + down",
    "examples": [
      {
        "sentence": "She turned down the job offer.",
        "translation": "She declined the job offer."
      },
      {
        "sentence": "Please turn the music down after ten.",
        "translation": "Please lower the music volume after ten o'clock."
      }
    ]
  },
  {
    "id": "en_a2_54",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "give back",
    "title": "give back (Phrasal Verb)",
    "shortExplanation": "Return something borrowed to its owner, or contribute positively to a community.",
    "longExplanation": "Separable when returning an object ('give the book back' / 'give it back'). Can also be used without an object for charity or gratitude ('give back to the community').",
    "formation": "Subject + give (+ Object) + back (+ to + Person)",
    "examples": [
      {
        "sentence": "Don't forget to give back my charger.",
        "translation": "Remember to return my charger to me."
      },
      {
        "sentence": "He wants to give back to his hometown.",
        "translation": "He wants to contribute something helpful to his hometown."
      }
    ]
  },
  {
    "id": "en_a2_55",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "hang out",
    "title": "hang out (Phrasal Verb)",
    "shortExplanation": "Spend relaxed, unstructured time with friends or at a favorite place.",
    "longExplanation": "Inseparable casual verb very common in vlogs and everyday speech. Use 'with + Person' or 'at/in + Place'.",
    "formation": "Subject + hang out (+ with + Person / at + Place)",
    "examples": [
      {
        "sentence": "We usually hang out at the park on Sundays.",
        "translation": "We usually spend relaxed time together at the park on Sundays."
      },
      {
        "sentence": "Do you want to hang out after class?",
        "translation": "Would you like to spend time together after class?"
      }
    ]
  },
  {
    "id": "en_a2_56",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "check out",
    "title": "check out (Phrasal Verb)",
    "shortExplanation": "Look closely at something interesting, pay and leave a hotel, or borrow from a library.",
    "longExplanation": "Separable when recommending or inspecting something ('Check this out!' / 'check out that channel'). Inseparable when leaving a hotel ('check out by noon').",
    "formation": "Subject + check out + Noun  |  check + Noun + out",
    "examples": [
      {
        "sentence": "Check out this view from the roof!",
        "translation": "Take a look at this view from the roof!"
      },
      {
        "sentence": "We have to check out of the hotel by eleven.",
        "translation": "We must leave and settle our hotel room by eleven o'clock."
      }
    ]
  },
  {
    "id": "en_a2_57",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "set up",
    "title": "set up (Phrasal Verb)",
    "shortExplanation": "Arrange, install, organize an event/meeting, or start a business/system.",
    "longExplanation": "Separable phrasal verb widely used in tech, work, and daily life ('set up a meeting', 'set it up').",
    "formation": "Subject + set up + System/Event  |  set + Noun + up",
    "examples": [
      {
        "sentence": "Let me set up the projector before we begin.",
        "translation": "Let me get the projector ready before we start."
      },
      {
        "sentence": "They set up a small bakery last year.",
        "translation": "They started a small bakery last year."
      }
    ]
  },
  {
    "id": "en_a2_58",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "sign up",
    "title": "sign up (Phrasal Verb)",
    "shortExplanation": "Register or enroll for a course, service, event, or membership.",
    "longExplanation": "Inseparable when registering yourself ('sign up for a class'); separable when registering someone else ('sign him up').",
    "formation": "Subject + sign up (+ for + Course/Event)",
    "examples": [
      {
        "sentence": "I signed up for a weekend pottery class.",
        "translation": "I registered for a weekend pottery class."
      },
      {
        "sentence": "You can sign up online in two minutes.",
        "translation": "You can create an account or register online in two minutes."
      }
    ]
  },
  {
    "id": "en_a2_59",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "calm down",
    "title": "calm down (Phrasal Verb)",
    "shortExplanation": "Become less angry, anxious, or excited — or help someone else relax.",
    "longExplanation": "Works both intransitively ('Calm down!') and transitively/separably ('calm him down').",
    "formation": "Subject + calm (+ Person) + down",
    "examples": [
      {
        "sentence": "Take a deep breath and calm down.",
        "translation": "Breathe deeply and relax."
      },
      {
        "sentence": "Soft music helped calm the baby down.",
        "translation": "Gentle music helped soothe the baby."
      }
    ]
  },
  {
    "id": "en_a2_60",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "slow down",
    "title": "slow down (Phrasal Verb)",
    "shortExplanation": "Reduce speed or pace, or live/work less frantically.",
    "longExplanation": "Used literally for vehicles/walking/speech and figuratively for pacing work or life. Separable when causing something else to slow ('slow it down').",
    "formation": "Subject + slow (+ Noun) + down",
    "examples": [
      {
        "sentence": "Could you slow down a little when you speak?",
        "translation": "Could you speak a bit more slowly?"
      },
      {
        "sentence": "Traffic slowed down near the bridge.",
        "translation": "Cars began moving more slowly near the bridge."
      }
    ]
  },
  {
    "id": "en_a2_61",
    "language": "en",
    "level": "CEFR A2",
    "pattern": "make sure",
    "title": "make sure — Ensuring Something Happens",
    "shortExplanation": "Check or take action to be completely certain that something happens or is true.",
    "longExplanation": "Followed by a '(that) + Clause' (present tense even for future reference) or 'of + Noun'. Extremely common in instructions, advice, and tutorials.",
    "formation": "make sure + (that) + Subject + Verb  |  make sure of + Noun",
    "examples": [
      {
        "sentence": "Make sure you lock the door before bed.",
        "translation": "Be certain that you lock the door before going to sleep."
      },
      {
        "sentence": "I checked twice to make sure everything was packed.",
        "translation": "I verified twice so I was certain nothing was forgotten."
      }
    ]
  },
  {
    "id": "en_b1_73",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "get + Past Participle (V3)",
    "title": "get + V3 — Conversational Get-Passive",
    "shortExplanation": "Informal passive highlighting an event, change of state, or unexpected outcome ('got fired', 'get married', 'got stuck').",
    "longExplanation": "In spoken English, 'get + V3' often replaces 'be + V3' to emphasize action, suddenness, or personal impact (e.g., 'He got promoted', 'My bike got stolen'). Rarely used with stative verbs like 'know' or 'believe'.",
    "formation": "Subject + get / gets / got / getting + Past Participle (V3)",
    "examples": [
      {
        "sentence": "We got stuck in traffic for an hour.",
        "translation": "We were trapped in traffic for an hour."
      },
      {
        "sentence": "She got promoted to senior designer.",
        "translation": "She was promoted to senior designer."
      }
    ]
  },
  {
    "id": "en_b1_74",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "take care of",
    "title": "take care of (Phrasal Verb)",
    "shortExplanation": "Look after someone/something, or handle a task or responsibility.",
    "longExplanation": "Inseparable three-word phrasal verb: always place the object after 'of' ('take care of the kids', 'take care of the bill').",
    "formation": "Subject + take care of + Person / Task / Thing",
    "examples": [
      {
        "sentence": "She takes care of her younger brother after school.",
        "translation": "She looks after her younger brother after school."
      },
      {
        "sentence": "Don't worry, I'll take care of the booking.",
        "translation": "Don't worry, I will handle the reservation."
      }
    ]
  },
  {
    "id": "en_b1_75",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "look forward to",
    "title": "look forward to (Phrasal Verb)",
    "shortExplanation": "Feel excited and eager about something that will happen in the future.",
    "longExplanation": "Because 'to' is a preposition here (not an infinitive marker), it MUST be followed by a noun or gerund (V-ing): 'look forward to seeing you', never 'look forward to see you'.",
    "formation": "Subject + look forward to + Noun / V-ing",
    "examples": [
      {
        "sentence": "I'm really looking forward to seeing you next week.",
        "translation": "I am very excited to see you next week."
      },
      {
        "sentence": "We look forward to your reply.",
        "translation": "We eagerly await your response."
      }
    ]
  },
  {
    "id": "en_b1_76",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "put up with",
    "title": "put up with (Phrasal Verb)",
    "shortExplanation": "Tolerate or endure an unpleasant person, habit, or situation without complaining.",
    "longExplanation": "Inseparable three-word phrasal verb: 'I can't put up with this noise anymore.' Common in both spoken and semi-formal English.",
    "formation": "Subject + put up with + Noun / V-ing",
    "examples": [
      {
        "sentence": "I don't know how you put up with that noise.",
        "translation": "I don't understand how you tolerate that noise."
      },
      {
        "sentence": "She refused to put up with rude behavior.",
        "translation": "She refused to endure impolite treatment."
      }
    ]
  },
  {
    "id": "en_b1_77",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "get along with",
    "title": "get along with (Phrasal Verb)",
    "shortExplanation": "Have a friendly, harmonious relationship with someone (British equivalent: 'get on with').",
    "longExplanation": "Inseparable three-word phrasal verb. Can also drop 'with' when the subject is plural ('They get along great').",
    "formation": "Subject + get along (+ with + Person)",
    "examples": [
      {
        "sentence": "She gets along really well with her coworkers.",
        "translation": "She has a very friendly relationship with her colleagues."
      },
      {
        "sentence": "Do you and your roommate get along?",
        "translation": "Do you and your roommate have a good relationship?"
      }
    ]
  },
  {
    "id": "en_b1_78",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "come up with",
    "title": "come up with (Phrasal Verb)",
    "shortExplanation": "Think of, invent, or produce an idea, plan, answer, or needed amount of money.",
    "longExplanation": "Inseparable three-word phrasal verb. Much more natural in spoken English than 'invent' when talking about ideas or solutions.",
    "formation": "Subject + come up with + Idea / Plan / Solution",
    "examples": [
      {
        "sentence": "We need to come up with a simpler design.",
        "translation": "We need to think of a simpler design."
      },
      {
        "sentence": "She came up with a clever excuse.",
        "translation": "She invented a clever excuse."
      }
    ]
  },
  {
    "id": "en_b1_79",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "feel like + V-ing / Noun",
    "title": "feel like + V-ing / Noun — Being in the Mood",
    "shortExplanation": "Expresses a present desire or mood to do or have something ('in the mood for').",
    "longExplanation": "Followed by a gerund (V-ing) or a noun: 'I feel like eating ramen' / 'I don't feel like going out'. Can also mean 'seem like' ('It feels like summer').",
    "formation": "Subject + (don't/doesn't) feel like + V-ing / Noun",
    "examples": [
      {
        "sentence": "I don't feel like cooking tonight.",
        "translation": "I am not in the mood to cook tonight."
      },
      {
        "sentence": "Do you feel like going for a walk?",
        "translation": "Would you like to go for a walk?"
      }
    ]
  },
  {
    "id": "en_b1_80",
    "language": "en",
    "level": "CEFR B1",
    "pattern": "It takes + Time + to + Verb",
    "title": "It takes + Time + to + Verb — Duration Required",
    "shortExplanation": "States how much time or effort is required to complete an action.",
    "longExplanation": "Use dummy subject 'It' + take (any tense: takes/took/will take) + optional person + time duration + to-infinitive.",
    "formation": "It + takes / took / will take (+ Person) + Time + to + Base Verb",
    "examples": [
      {
        "sentence": "It takes about twenty minutes to walk there.",
        "translation": "Walking there requires about twenty minutes."
      },
      {
        "sentence": "It took me two weeks to finish the project.",
        "translation": "I needed two weeks to complete the project."
      }
    ]
  },
  {
    "id": "en_b2_63",
    "language": "en",
    "level": "CEFR B2",
    "pattern": "might as well + Verb",
    "title": "might as well + Verb — Pragmatic Suggestion",
    "shortExplanation": "Suggests doing something because there is no better option or nothing to lose ('may as well').",
    "longExplanation": "'Might as well' (or 'may as well') + Base Verb conveys a relaxed, practical attitude: doing X makes sense given the current circumstances.",
    "formation": "Subject + might / may + as well + Base Verb",
    "examples": [
      {
        "sentence": "Since the bus is delayed, we might as well walk.",
        "translation": "Because the bus is late, walking is the best option."
      },
      {
        "sentence": "We're already downtown, so we may as well grab lunch.",
        "translation": "Since we are already downtown, we should just have lunch too."
      }
    ]
  },
  {
    "id": "en_b2_64",
    "language": "en",
    "level": "CEFR B2",
    "pattern": "even if",
    "title": "even if — Hypothetical Concession",
    "shortExplanation": "Introduces an extreme or hypothetical condition that will NOT change the main outcome.",
    "longExplanation": "Unlike 'even though' (which introduces a known fact), 'even if' introduces an imagined or uncertain condition: 'Even if it rains tomorrow, we'll still hike.'",
    "formation": "Even if + Condition Clause, Main Clause",
    "examples": [
      {
        "sentence": "Even if it rains tomorrow, we'll still go hiking.",
        "translation": "Whether or not it rains tomorrow, we will still go hiking."
      },
      {
        "sentence": "I wouldn't buy it even if it were half price.",
        "translation": "Even at a 50% discount, I would still not buy it."
      }
    ]
  },
  {
    "id": "en_b2_65",
    "language": "en",
    "level": "CEFR B2",
    "pattern": "as far as ... know / concerned",
    "title": "as far as ... — Limiting Scope or Perspective",
    "shortExplanation": "Frames a statement within the limits of one's knowledge or personal viewpoint.",
    "longExplanation": "Common idiomatic frames: 'As far as I know' (to the best of my knowledge) and 'As far as I'm concerned' (from my point of view). Great for natural hedging in discussions.",
    "formation": "As far as + Subject + know(s) / be concerned, + Main Clause",
    "examples": [
      {
        "sentence": "As far as I know, the shop is still open.",
        "translation": "To the best of my knowledge, the shop is still open."
      },
      {
        "sentence": "As far as I'm concerned, the plan looks solid.",
        "translation": "From my perspective, the plan looks reliable."
      }
    ]
  }
];
