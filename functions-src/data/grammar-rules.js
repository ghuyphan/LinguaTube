/**
 * Shared Declarative Grammar Rules for English (`en`) and Vietnamese (`vi`).
 *
 * Single source of truth consumed by:
 *   1. `scripts/build-grammar-rules.mjs` -> generates `public/data/grammar/rules/{en,vi}.json`
 *      for Flutter offline use via `GET /api/grammar?lang={en|vi}&type=rules`.
 *   2. `functions-src/services/grammar-detector.js` -> powers stateless `POST /api/grammar-detect`.
 */

export const EN_GRAMMAR_RULES = {
    "version": 2,
    "language": "en",
    "nlpRules": [
        {
            "id": "en_c1_03",
            "match": "(hardly|scarcely) had .+? when",
            "priority": 100
        },
        {
            "id": "en_c1_20",
            "match": "no sooner had .+? than",
            "priority": 100
        },
        {
            "id": "en_c1_01",
            "match": "(never|seldom|rarely|not once) (have|has|had|did|do|does|will|would|can|could) #Pronoun #Verb",
            "priority": 98
        },
        {
            "id": "en_c1_18",
            "match": "not until .+? (did|had|was|were|could|would) (#Noun|#Pronoun)",
            "priority": 98
        },
        {
            "id": "en_c1_19",
            "match": "little (did|does|do) (#Noun|#Pronoun) (know|realize|realise|suspect|expect)",
            "priority": 98
        },
        {
            "id": "en_c1_21",
            "match": "^were (#Noun|#Pronoun) to #Verb",
            "priority": 97
        },
        {
            "id": "en_c1_04",
            "match": "^(had|should|were) #Pronoun (#PastParticiple|not|#Verb)",
            "priority": 95
        },
        {
            "id": "en_c1_08",
            "match": "(it is|its|high|about) (high|about) time .+? #PastTense",
            "priority": 95
        },
        {
            "id": "en_c1_09",
            "match": "(as if|as though) #Noun (were|had|#PastTense)",
            "priority": 94
        },
        {
            "id": "en_c1_22",
            "match": "^but for #Determiner? #Noun",
            "priority": 94
        },
        {
            "id": "en_c2_21",
            "match": "(be that as it may|suffice it to say)",
            "priority": 96
        },
        {
            "id": "en_c1_05",
            "match": "^(it is|it was) .+? (that|who) #Verb",
            "priority": 86
        },
        {
            "id": "en_c1_06",
            "match": "^what #Noun (#Verb)+ (is|was|are|were)",
            "priority": 85
        },
        {
            "id": "en_c1_10",
            "match": "^(so|neither|nor) (do|does|did|have|has|had|am|is|are|was|were|will|would|can|could|should) #Noun$",
            "priority": 90
        },
        {
            "id": "en_c1_11",
            "match": "(think|hope|suppose|guess|believe|am afraid) so$",
            "priority": 85
        },
        {
            "id": "en_c2_01",
            "match": "(provided that|providing that|on condition that|as long as)",
            "priority": 88
        },
        {
            "id": "en_c2_02",
            "match": "(suppose|supposing|what if) #Noun (#Verb)",
            "priority": 85
        },
        {
            "id": "en_c2_14",
            "match": "(will|wont) have been #Gerund",
            "priority": 95
        },
        {
            "id": "en_b2_03",
            "match": "(must|mustve) have? #PastParticiple",
            "priority": 92
        },
        {
            "id": "en_b2_04",
            "match": "(cannot|could not|cant|couldnt) have #PastParticiple",
            "priority": 92
        },
        {
            "id": "en_b2_05",
            "match": "(should|shouldnt|ought to|shouldve) have? #PastParticiple",
            "priority": 92
        },
        {
            "id": "en_b2_06",
            "match": "(might|may|could|mightve|couldve) have? #PastParticiple",
            "priority": 92
        },
        {
            "id": "en_b2_02",
            "match": "had been #Gerund",
            "priority": 92
        },
        {
            "id": "en_b2_01",
            "match": "had #PastParticiple",
            "notMatch": "had been #Gerund",
            "priority": 86
        },
        {
            "id": "en_b2_07",
            "match": "if .+? had #PastParticiple .+? (would|could|might) have #PastParticiple",
            "priority": 95
        },
        {
            "id": "en_b2_09",
            "match": "(will|would|should|must|can|could|may|might) be #PastParticiple",
            "priority": 88
        },
        {
            "id": "en_b2_10",
            "match": "(have|has|had|get|got|getting) (my|your|his|her|its|our|their|the|this|that) #Noun+ #PastParticiple",
            "priority": 90
        },
        {
            "id": "en_b2_14",
            "match": "(wish|wishes|wished) #Noun (#PastTense|were|could)",
            "notMatch": "had #PastParticiple",
            "priority": 86
        },
        {
            "id": "en_b2_15",
            "match": "(wish|wishes|wished) #Noun had #PastParticiple",
            "priority": 90
        },
        {
            "id": "en_b2_16",
            "match": "(wish|wishes|wished) #Noun would #Verb",
            "priority": 88
        },
        {
            "id": "en_b2_20",
            "match": "(am|is|are|was|were|get|got|getting) used to (#Gerund|#Noun)",
            "priority": 92
        },
        {
            "id": "en_b2_23",
            "match": "ought (not )?to #Verb",
            "priority": 88
        },
        {
            "id": "en_b2_30",
            "match": "(cannot|could not|cant|couldnt) help #Gerund",
            "priority": 93
        },
        {
            "id": "en_b2_31",
            "match": "(no use|no point in?) #Gerund",
            "priority": 93
        },
        {
            "id": "en_b2_32",
            "match": "(am|is|are|was|were) bound to #Verb",
            "priority": 92
        },
        {
            "id": "en_b2_33",
            "match": "(am|is|are|was|were) (just )?about to #Verb",
            "priority": 92
        },
        {
            "id": "en_b2_35",
            "match": "no matter (how|what|who|where|when|which)",
            "priority": 92
        },
        {
            "id": "en_b2_63",
            "match": "(might|may) as well #Verb",
            "priority": 93
        },
        {
            "id": "en_b2_64",
            "match": "even if",
            "priority": 91
        },
        {
            "id": "en_b2_65",
            "match": "as far as .+? (know|knows|concerned)",
            "priority": 93
        },
        {
            "id": "en_b1_05",
            "match": "(have|has) been #Gerund",
            "priority": 94
        },
        {
            "id": "en_b1_14",
            "match": "(have|has) been #PastParticiple",
            "priority": 91
        },
        {
            "id": "en_b1_01",
            "match": "(have|has) (already|just|never|ever)? #PastParticiple",
            "notMatch": "(have|has) been (#Gerund|#PastParticiple)",
            "priority": 82
        },
        {
            "id": "en_b1_04",
            "match": "(have|has) #PastParticiple .+? (for|since) (#Value|#Date|#Noun)",
            "priority": 88
        },
        {
            "id": "en_b1_06",
            "match": "(was|were) #Gerund",
            "priority": 83
        },
        {
            "id": "en_b1_24",
            "match": "(will|wont) be #Gerund",
            "priority": 89
        },
        {
            "id": "en_b1_25",
            "match": "(will|wont) have #PastParticiple",
            "priority": 89
        },
        {
            "id": "en_b1_12",
            "match": "(am|is|are) #PastParticiple by?",
            "priority": 80
        },
        {
            "id": "en_b1_13",
            "match": "(was|were) #PastParticiple by?",
            "priority": 80
        },
        {
            "id": "en_b1_21",
            "match": "used to #Verb",
            "notMatch": "(am|is|are|was|were|get|got|getting) used to",
            "priority": 87
        },
        {
            "id": "en_b1_28",
            "match": "had better (not )?#Verb",
            "priority": 93
        },
        {
            "id": "en_b1_29",
            "match": "would rather (not )?#Verb",
            "priority": 93
        },
        {
            "id": "en_b1_30",
            "match": "(am|is|are|was|were) (not )?supposed to #Verb",
            "priority": 92
        },
        {
            "id": "en_b1_31",
            "match": "(am|is|are|was|were|will be) (not )?allowed to #Verb",
            "priority": 92
        },
        {
            "id": "en_b1_33",
            "match": "by the time #Noun #Verb",
            "priority": 90
        },
        {
            "id": "en_b1_34",
            "match": "prefer #Noun to #Noun",
            "priority": 88
        },
        {
            "id": "en_b1_34",
            "match": "prefer to #Verb rather than #Verb",
            "priority": 92
        },
        {
            "id": "en_b1_35",
            "match": "(get|got|getting) #Pronoun to #Verb",
            "priority": 88
        },
        {
            "id": "en_b1_26",
            "match": "(in order to|so as to) #Verb",
            "priority": 86
        },
        {
            "id": "en_b1_23",
            "match": "^(although|even though|though|despite|in spite of)",
            "priority": 84
        },
        {
            "id": "en_b1_09",
            "match": "^if #Noun (#PresentTense|#Verb) .+? (will|can|may|might)",
            "priority": 86
        },
        {
            "id": "en_b1_10",
            "match": "^if #Noun (#PastTense|were) .+? (would|could|might)",
            "priority": 86
        },
        {
            "id": "en_b1_73",
            "match": "(get|gets|got|getting) #PastParticiple",
            "priority": 86
        },
        {
            "id": "en_b1_74",
            "match": "(take|takes|took|taking|taken) care of",
            "priority": 92
        },
        {
            "id": "en_b1_75",
            "match": "(look|looks|looked|looking) forward to",
            "priority": 93
        },
        {
            "id": "en_b1_76",
            "match": "(put|puts|putting) up with",
            "priority": 93
        },
        {
            "id": "en_b1_77",
            "match": "(get|gets|got|getting) along with?",
            "priority": 92
        },
        {
            "id": "en_b1_78",
            "match": "(come|comes|came|coming) up with",
            "priority": 93
        },
        {
            "id": "en_b1_79",
            "match": "(feel|feels|felt|feeling) like (#Gerund|#Determiner? #Noun)",
            "priority": 91
        },
        {
            "id": "en_b1_80",
            "match": "it (takes|took|will take) .+? to #Verb",
            "priority": 91
        },
        {
            "id": "en_a1_25",
            "match": "^(let us|lets) (not )?#Verb",
            "priority": 90
        },
        {
            "id": "en_a1_26",
            "match": "^(how|what) about (#Gerund|#Determiner? #Noun)",
            "priority": 90
        },
        {
            "id": "en_a1_27",
            "match": "would (you )?like (to #Verb|#Determiner #Noun)",
            "priority": 89
        },
        {
            "id": "en_a2_07",
            "match": "(am|is|are) going to #Verb",
            "priority": 87
        },
        {
            "id": "en_a1_29",
            "match": "(want|wants|wanted|need|needs|needed) to #Verb",
            "priority": 82
        },
        {
            "id": "en_a1_16",
            "match": "there (is|are|was|were) #Determiner? #Noun",
            "priority": 81
        },
        {
            "id": "en_a2_27",
            "match": "(am|is|are|was|were|will be) able to #Verb",
            "priority": 89
        },
        {
            "id": "en_a2_13",
            "match": "(have|has|had|do not have|does not have|did not have) to #Verb",
            "priority": 85
        },
        {
            "id": "en_a2_29",
            "match": "too (#Adjective|#Adverb) (for #Noun )?to #Verb",
            "priority": 89
        },
        {
            "id": "en_a2_30",
            "match": "(#Adjective|#Adverb) enough (for #Noun )?to #Verb",
            "priority": 89
        },
        {
            "id": "en_a2_32",
            "match": "(let|lets|make|makes|made) (me|us|him|her|them|you) #Infinitive",
            "priority": 85
        },
        {
            "id": "en_a2_33",
            "match": "(each other|one another)",
            "priority": 91
        },
        {
            "id": "en_a2_34",
            "match": "as soon as #Noun #Verb",
            "priority": 90
        },
        {
            "id": "en_a2_11",
            "match": "(should|should not|shouldnt) #Verb",
            "notMatch": "should have #PastParticiple",
            "priority": 78
        },
        {
            "id": "en_a2_12",
            "match": "(must|must not|mustnt) #Verb",
            "notMatch": "must have #PastParticiple",
            "priority": 78
        },
        {
            "id": "en_a2_23",
            "match": "(have|has) got #Determiner? #Noun",
            "priority": 83
        },
        {
            "id": "en_a2_48",
            "match": "gonna #Verb",
            "priority": 91
        },
        {
            "id": "en_a2_49",
            "match": "wanna #Verb",
            "priority": 91
        },
        {
            "id": "en_a2_50",
            "match": "gotta #Verb",
            "priority": 91
        },
        {
            "id": "en_a2_61",
            "match": "(make|makes|made|making) sure",
            "priority": 91
        }
    ],
    "templates": [
        {
            "id": "en_b2_03",
            "priority": 94,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "mustve",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_03",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "surf",
                    "val": "must",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_04",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "cant",
                        "cannot",
                        "couldnt"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_05",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "should",
                        "shouldnt"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_05",
            "priority": 94,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "shouldve",
                        "shouldntve"
                    ],
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_06",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "might",
                        "may",
                        "could"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_06",
            "priority": 94,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "mightve",
                        "couldve"
                    ],
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_c2_14",
            "priority": 96,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "will",
                        "wont",
                        "ill",
                        "youll",
                        "hell",
                        "shell",
                        "itll",
                        "well",
                        "theyll"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "been",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "gerund",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_24",
            "priority": 92,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "will",
                        "wont",
                        "ill",
                        "youll",
                        "hell",
                        "shell",
                        "itll",
                        "well",
                        "theyll"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "be",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "gerund",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_25",
            "priority": 92,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "will",
                        "wont",
                        "ill",
                        "youll",
                        "hell",
                        "shell",
                        "itll",
                        "well",
                        "theyll"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "have",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_14",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "have",
                        "has",
                        "haven't",
                        "hasn't",
                        "havent",
                        "hasnt",
                        "ive",
                        "youve",
                        "weve",
                        "theyve"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "been",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "passiveParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_09",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "will",
                        "wont",
                        "would",
                        "wouldnt",
                        "should",
                        "shouldnt",
                        "must",
                        "mustnt",
                        "can",
                        "cant",
                        "cannot",
                        "could",
                        "couldnt",
                        "may",
                        "might"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "be",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "passiveParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_12",
            "priority": 84,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "am",
                        "is",
                        "are",
                        "isnt",
                        "arent"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "adverb",
                    "min": 0,
                    "max": 1,
                    "bind": false
                },
                {
                    "op": "morph",
                    "morph": "passiveParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_13",
            "priority": 84,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "was",
                        "were",
                        "wasnt",
                        "werent"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "adverb",
                    "min": 0,
                    "max": 1,
                    "bind": false
                },
                {
                    "op": "morph",
                    "morph": "passiveParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_73",
            "priority": 88,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "get",
                        "gets",
                        "got",
                        "getting"
                    ],
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "passiveParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_a2_07",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "am",
                        "is",
                        "are",
                        "isnt",
                        "arent",
                        "im",
                        "youre",
                        "were",
                        "theyre",
                        "hes",
                        "shes",
                        "its"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "going",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b2_21",
            "priority": 92,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "was",
                        "were",
                        "wasnt",
                        "werent"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "going",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b2_20",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "am",
                        "is",
                        "are",
                        "was",
                        "were",
                        "be",
                        "get",
                        "gets",
                        "got",
                        "getting",
                        "im",
                        "youre",
                        "were",
                        "theyre",
                        "hes",
                        "shes"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "used",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_21",
            "priority": 90,
            "anchorSlot": 0,
            "excludePrev": [
                "am",
                "is",
                "are",
                "was",
                "were",
                "be",
                "been",
                "get",
                "gets",
                "got",
                "getting",
                "im",
                "youre",
                "were",
                "theyre",
                "hes",
                "shes"
            ],
            "slots": [
                {
                    "op": "surf",
                    "val": "used",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_29",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "too",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_30",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                },
                {
                    "op": "surf",
                    "val": "enough",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a1_25",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "lets",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "not",
                    "min": 0,
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a1_29",
            "priority": 86,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "want",
                        "wants",
                        "wanted",
                        "need",
                        "needs",
                        "needed"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_13",
            "priority": 88,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "have",
                        "has",
                        "had"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_32",
            "priority": 89,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "let",
                        "lets",
                        "make",
                        "makes",
                        "made"
                    ],
                    "bind": true
                },
                {
                    "op": "alt",
                    "vals": [
                        "me",
                        "us",
                        "him",
                        "her",
                        "them",
                        "you"
                    ],
                    "bind": false
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b1_35",
            "priority": 90,
            "anchorSlot": 2,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "get",
                        "gets",
                        "got",
                        "getting"
                    ],
                    "bind": true
                },
                {
                    "op": "alt",
                    "vals": [
                        "me",
                        "us",
                        "him",
                        "her",
                        "them",
                        "you"
                    ],
                    "bind": false
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b2_15",
            "priority": 93,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "wish",
                        "wishes",
                        "wished"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "pronoun",
                    "bind": false
                },
                {
                    "op": "alt",
                    "vals": [
                        "had",
                        "hadnt"
                    ],
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "pastParticiple",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_16",
            "priority": 92,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "wish",
                        "wishes",
                        "wished"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "pronoun",
                    "bind": false
                },
                {
                    "op": "alt",
                    "vals": [
                        "would",
                        "wouldnt"
                    ],
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b2_14",
            "priority": 89,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "wish",
                        "wishes",
                        "wished"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "pronoun",
                    "bind": false
                },
                {
                    "op": "alt",
                    "vals": [
                        "were",
                        "could",
                        "knew",
                        "had"
                    ],
                    "bind": true
                }
            ]
        },
        {
            "id": "en_c1_19",
            "priority": 97,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "little",
                    "bind": true
                },
                {
                    "op": "alt",
                    "vals": [
                        "did",
                        "does",
                        "do"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "pronoun",
                    "bind": false
                },
                {
                    "op": "alt",
                    "vals": [
                        "know",
                        "realize",
                        "realise",
                        "suspect",
                        "expect"
                    ],
                    "bind": true
                }
            ]
        },
        {
            "id": "en_c1_08",
            "priority": 95,
            "anchorSlot": 2,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "its",
                        "is"
                    ],
                    "bind": false
                },
                {
                    "op": "alt",
                    "vals": [
                        "high",
                        "about"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "time",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_c1_01",
            "priority": 96,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "never",
                        "seldom",
                        "rarely"
                    ],
                    "bind": true
                },
                {
                    "op": "alt",
                    "vals": [
                        "have",
                        "has",
                        "had",
                        "did",
                        "do",
                        "does",
                        "will",
                        "would",
                        "can",
                        "could"
                    ],
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "pronoun",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b1_26",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "surf",
                    "val": "in",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "order",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_26",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "surf",
                    "val": "so",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "as",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_a2_48",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "gonna",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_49",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "wanna",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_a2_50",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "gotta",
                    "bind": true
                },
                {
                    "op": "morph",
                    "morph": "infinitive",
                    "bind": false
                }
            ]
        },
        {
            "id": "en_b1_79",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "feel",
                        "feels",
                        "felt",
                        "feeling"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "like",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b2_63",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "might",
                        "may"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "as",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "well",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_74",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "take",
                        "takes",
                        "took",
                        "taking",
                        "taken"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "care",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "of",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_75",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "look",
                        "looks",
                        "looked",
                        "looking"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "forward",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "to",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_76",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "put",
                        "puts",
                        "putting"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "up",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "with",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_77",
            "priority": 92,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "get",
                        "gets",
                        "got",
                        "getting"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "along",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "with",
                    "min": 0,
                    "bind": true
                }
            ]
        },
        {
            "id": "en_b1_78",
            "priority": 93,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "come",
                        "comes",
                        "came",
                        "coming"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "up",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "with",
                    "bind": true
                }
            ]
        },
        {
            "id": "en_a2_61",
            "priority": 91,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "alt",
                    "vals": [
                        "make",
                        "makes",
                        "made",
                        "making"
                    ],
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "sure",
                    "bind": true
                }
            ]
        }
    ],
    "splitRules": [
        {
            "id": "en_b1_80",
            "left": "it takes",
            "right": "to",
            "maxSpanChars": 50,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 91
        },
        {
            "id": "en_b1_80",
            "left": "it took",
            "right": "to",
            "maxSpanChars": 50,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 91
        },
        {
            "id": "en_a2_31",
            "left": "both",
            "right": "and",
            "maxSpanChars": 75,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 84
        },
        {
            "id": "en_a2_31",
            "left": "either",
            "right": "or",
            "maxSpanChars": 75,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 86
        },
        {
            "id": "en_a2_31",
            "left": "neither",
            "right": "nor",
            "maxSpanChars": 75,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 88
        },
        {
            "id": "en_a2_35",
            "left": "so",
            "right": "that",
            "maxSpanChars": 55,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 84
        },
        {
            "id": "en_c1_02",
            "left": "not only",
            "right": "but also",
            "maxSpanChars": 95,
            "sameClauseOnly": false,
            "priority": 95
        },
        {
            "id": "en_b2_34",
            "left": "the more",
            "right": "the more",
            "maxSpanChars": 90,
            "sameClauseOnly": false,
            "requireMiddleWords": true,
            "priority": 94
        },
        {
            "id": "en_b2_34",
            "left": "the sooner",
            "right": "the better",
            "maxSpanChars": 70,
            "sameClauseOnly": false,
            "priority": 95
        },
        {
            "id": "en_b2_34",
            "left": "the sooner",
            "right": "the less",
            "maxSpanChars": 80,
            "sameClauseOnly": false,
            "priority": 95
        },
        {
            "id": "en_b2_34",
            "left": "the harder",
            "right": "the more",
            "maxSpanChars": 80,
            "sameClauseOnly": false,
            "priority": 94
        },
        {
            "id": "en_c1_20",
            "left": "no sooner",
            "right": "than",
            "maxSpanChars": 80,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 96
        },
        {
            "id": "en_c1_03",
            "left": "hardly",
            "right": "when",
            "maxSpanChars": 80,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 95
        },
        {
            "id": "en_c1_03",
            "left": "scarcely",
            "right": "when",
            "maxSpanChars": 80,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 95
        },
        {
            "id": "en_b2_65",
            "left": "as far as",
            "right": "know",
            "maxSpanChars": 45,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 93
        },
        {
            "id": "en_b2_65",
            "left": "as far as",
            "right": "concerned",
            "maxSpanChars": 55,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 93
        }
    ],
    "phrasalVerbs": [
        {
            "id": "en_a2_36",
            "verb": "wake",
            "particle": "up",
            "separable": true,
            "priority": 87
        },
        {
            "id": "en_a2_37",
            "verb": "go",
            "particle": "back",
            "separable": false,
            "priority": 87
        },
        {
            "id": "en_a2_38",
            "verb": "go",
            "particle": "out",
            "separable": false,
            "priority": 87
        },
        {
            "id": "en_a2_39",
            "verb": "come",
            "particle": "on",
            "separable": false,
            "priority": 86
        },
        {
            "id": "en_a2_40",
            "verb": "look",
            "particle": "after",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_a2_41",
            "verb": "look",
            "particle": "up",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_42",
            "verb": "put",
            "particle": "on",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_43",
            "verb": "take",
            "particle": "off",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_44",
            "verb": "turn",
            "particle": "on",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_45",
            "verb": "write",
            "particle": "down",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_46",
            "verb": "pick",
            "particle": "up",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_47",
            "verb": "grow",
            "particle": "up",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_a2_51",
            "verb": "turn",
            "particle": "off",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_52",
            "verb": "turn",
            "particle": "up",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_a2_53",
            "verb": "turn",
            "particle": "down",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_54",
            "verb": "give",
            "particle": "back",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_55",
            "verb": "hang",
            "particle": "out",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_a2_56",
            "verb": "check",
            "particle": "out",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_57",
            "verb": "set",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_58",
            "verb": "sign",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_59",
            "verb": "calm",
            "particle": "down",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_a2_60",
            "verb": "slow",
            "particle": "down",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_36",
            "verb": "find",
            "particle": "out",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_37",
            "verb": "give",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_38",
            "verb": "go",
            "particle": "on",
            "separable": false,
            "priority": 87
        },
        {
            "id": "en_b1_39",
            "verb": "hold",
            "particle": "on",
            "separable": false,
            "priority": 88
        },
        {
            "id": "en_b1_40",
            "verb": "keep",
            "particle": "on",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_41",
            "verb": "keep",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_42",
            "verb": "break",
            "particle": "down",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_43",
            "verb": "bring",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_44",
            "verb": "carry",
            "particle": "on",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_45",
            "verb": "carry",
            "particle": "out",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_46",
            "verb": "catch",
            "particle": "up",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_47",
            "verb": "come",
            "particle": "across",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b1_48",
            "verb": "come",
            "particle": "up",
            "separable": false,
            "priority": 88
        },
        {
            "id": "en_b1_49",
            "verb": "count",
            "particle": "on",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_50",
            "verb": "cut",
            "particle": "down",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_51",
            "verb": "cut",
            "particle": "off",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_52",
            "verb": "deal",
            "particle": "with",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b1_53",
            "verb": "end",
            "particle": "up",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b1_54",
            "verb": "figure",
            "particle": "out",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b1_55",
            "verb": "fit",
            "particle": "in",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_b1_56",
            "verb": "follow",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_57",
            "verb": "get",
            "particle": "away",
            "separable": false,
            "priority": 88
        },
        {
            "id": "en_b1_58",
            "verb": "get",
            "particle": "back",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_b1_59",
            "verb": "get",
            "particle": "over",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_60",
            "verb": "get",
            "particle": "through",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_61",
            "verb": "hand",
            "particle": "in",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_62",
            "verb": "hang",
            "particle": "on",
            "separable": false,
            "priority": 88
        },
        {
            "id": "en_b1_63",
            "verb": "look",
            "particle": "back",
            "separable": false,
            "priority": 88
        },
        {
            "id": "en_b1_64",
            "verb": "make",
            "particle": "up",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_b1_65",
            "verb": "move",
            "particle": "on",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_66",
            "verb": "open",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_67",
            "verb": "point",
            "particle": "out",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b1_68",
            "verb": "put",
            "particle": "off",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b1_69",
            "verb": "run",
            "particle": "into",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b1_70",
            "verb": "run",
            "particle": "out",
            "separable": false,
            "priority": 89
        },
        {
            "id": "en_b1_71",
            "verb": "work",
            "particle": "out",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b1_72",
            "verb": "sort",
            "particle": "out",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b2_37",
            "verb": "account",
            "particle": "for",
            "separable": false,
            "priority": 91
        },
        {
            "id": "en_b2_38",
            "verb": "add",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b2_39",
            "verb": "ask",
            "particle": "out",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b2_40",
            "verb": "back",
            "particle": "up",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b2_41",
            "verb": "back",
            "particle": "down",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_42",
            "verb": "break",
            "particle": "through",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_43",
            "verb": "bring",
            "particle": "about",
            "separable": true,
            "priority": 91
        },
        {
            "id": "en_b2_44",
            "verb": "come",
            "particle": "about",
            "separable": false,
            "priority": 91
        },
        {
            "id": "en_b2_45",
            "verb": "do",
            "particle": "without",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_46",
            "verb": "draw",
            "particle": "on",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_47",
            "verb": "draw",
            "particle": "up",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b2_48",
            "verb": "enter",
            "particle": "into",
            "separable": false,
            "priority": 91
        },
        {
            "id": "en_b2_49",
            "verb": "factor",
            "particle": "in",
            "separable": true,
            "priority": 91
        },
        {
            "id": "en_b2_50",
            "verb": "give",
            "particle": "in",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_51",
            "verb": "go",
            "particle": "through",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_52",
            "verb": "hand",
            "particle": "over",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b2_53",
            "verb": "lay",
            "particle": "down",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b2_54",
            "verb": "phase",
            "particle": "in",
            "separable": true,
            "priority": 91
        },
        {
            "id": "en_b2_55",
            "verb": "put",
            "particle": "up",
            "separable": true,
            "priority": 88
        },
        {
            "id": "en_b2_56",
            "verb": "rule",
            "particle": "out",
            "separable": true,
            "priority": 91
        },
        {
            "id": "en_b2_57",
            "verb": "set",
            "particle": "out",
            "separable": true,
            "priority": 90
        },
        {
            "id": "en_b2_58",
            "verb": "settle",
            "particle": "down",
            "separable": false,
            "priority": 91
        },
        {
            "id": "en_b2_59",
            "verb": "show",
            "particle": "up",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_60",
            "verb": "stand",
            "particle": "for",
            "separable": false,
            "priority": 90
        },
        {
            "id": "en_b2_61",
            "verb": "take",
            "particle": "on",
            "separable": true,
            "priority": 89
        },
        {
            "id": "en_b2_62",
            "verb": "take",
            "particle": "over",
            "separable": true,
            "priority": 90
        }
    ]
};

export const VI_GRAMMAR_RULES = {
    "version": 2,
    "language": "vi",
    "sequenceRules": [
        {
            "id": "vi_c2_01",
            "pattern": "âu cũng là",
            "priority": 98
        },
        {
            "id": "vi_c2_04",
            "pattern": "thiết nghĩ",
            "priority": 96
        },
        {
            "id": "vi_c2_05",
            "pattern": "khó lòng mà",
            "priority": 97
        },
        {
            "id": "vi_c2_05",
            "pattern": "khó lòng",
            "priority": 93
        },
        {
            "id": "vi_c2_06",
            "pattern": "dẫn tới hệ quả tất yếu",
            "priority": 99
        },
        {
            "id": "vi_c2_07",
            "pattern": "nếu không muốn nói là",
            "priority": 99
        },
        {
            "id": "vi_c2_08",
            "pattern": "dù muốn dù không",
            "priority": 99
        },
        {
            "id": "vi_c2_11",
            "pattern": "không khỏi",
            "requiredNextPos": [
                "Verb",
                "Adjective"
            ],
            "priority": 93
        },
        {
            "id": "vi_c2_12",
            "pattern": "vô hình trung",
            "priority": 98
        },
        {
            "id": "vi_c2_13",
            "pattern": "nhất thiết phải",
            "priority": 97
        },
        {
            "id": "vi_c2_14",
            "pattern": "tựu trung lại",
            "priority": 98
        },
        {
            "id": "vi_c2_14",
            "pattern": "tựu trung",
            "priority": 94
        },
        {
            "id": "vi_c2_15",
            "pattern": "biết bao nhiêu mà kể",
            "priority": 99
        },
        {
            "id": "vi_c2_16",
            "pattern": "thử hỏi",
            "priority": 95
        },
        {
            "id": "vi_c1_17",
            "pattern": "xét về phương diện",
            "priority": 97
        },
        {
            "id": "vi_c1_18",
            "pattern": "không ngoại trừ khả năng",
            "priority": 98
        },
        {
            "id": "vi_c1_19",
            "pattern": "về bản chất",
            "priority": 96
        },
        {
            "id": "vi_c1_21",
            "pattern": "căn cứ vào",
            "priority": 95
        },
        {
            "id": "vi_c1_22",
            "pattern": "đứng trên góc độ",
            "priority": 97
        },
        {
            "id": "vi_c1_23",
            "pattern": "kéo theo hệ lụy",
            "priority": 98
        },
        {
            "id": "vi_c1_24",
            "pattern": "góp phần không nhỏ",
            "priority": 98
        },
        {
            "id": "vi_c1_25",
            "pattern": "tuy nhiên vẫn phải thừa nhận",
            "priority": 99
        },
        {
            "id": "vi_c1_26",
            "pattern": "làm dấy lên lo ngại",
            "priority": 98
        },
        {
            "id": "vi_c1_01",
            "pattern": "giá mà",
            "priority": 90
        },
        {
            "id": "vi_c1_02",
            "pattern": "tuy nhiên",
            "priority": 89
        },
        {
            "id": "vi_c1_03",
            "pattern": "do đó",
            "priority": 89
        },
        {
            "id": "vi_c1_04",
            "pattern": "tức là",
            "priority": 89
        },
        {
            "id": "vi_c1_06",
            "pattern": "quả thật",
            "priority": 90
        },
        {
            "id": "vi_c1_07",
            "pattern": "trái lại",
            "priority": 89
        },
        {
            "id": "vi_c1_08",
            "pattern": "xét về",
            "priority": 90
        },
        {
            "id": "vi_c1_11",
            "pattern": "chính là",
            "priority": 90
        },
        {
            "id": "vi_c1_12",
            "pattern": "dẫu sao",
            "priority": 89
        },
        {
            "id": "vi_c1_13",
            "pattern": "kể cả khi",
            "priority": 93
        },
        {
            "id": "vi_c1_14",
            "pattern": "về mặt",
            "priority": 90
        },
        {
            "id": "vi_c1_15",
            "pattern": "đồng thời",
            "priority": 88
        },
        {
            "id": "vi_c1_16",
            "pattern": "nói cách khác",
            "priority": 94
        },
        {
            "id": "vi_b2_03",
            "pattern": "cho dù",
            "priority": 90
        },
        {
            "id": "vi_b2_04",
            "pattern": "bất kể",
            "priority": 91
        },
        {
            "id": "vi_b2_15",
            "pattern": "hầu như",
            "priority": 90
        },
        {
            "id": "vi_b2_19",
            "pattern": "làm gì có",
            "priority": 93
        },
        {
            "id": "vi_b2_19",
            "pattern": "làm sao mà",
            "priority": 93
        },
        {
            "id": "vi_b2_20",
            "pattern": "đâu có",
            "priority": 88
        },
        {
            "id": "vi_b2_21",
            "pattern": "chẳng lẽ lại",
            "priority": 95
        },
        {
            "id": "vi_c1_05",
            "pattern": "chẳng lẽ",
            "priority": 88
        },
        {
            "id": "vi_b2_22",
            "pattern": "bất chấp",
            "priority": 91
        },
        {
            "id": "vi_b2_25",
            "pattern": "nói gì thì nói",
            "priority": 96
        },
        {
            "id": "vi_b2_26",
            "pattern": "xét cho cùng",
            "priority": 95
        },
        {
            "id": "vi_b2_27",
            "pattern": "trước sau gì cũng",
            "priority": 96
        },
        {
            "id": "vi_b2_28",
            "pattern": "chỉ tại",
            "priority": 91
        },
        {
            "id": "vi_b2_31",
            "pattern": "đến mức mà",
            "priority": 94
        },
        {
            "id": "vi_b2_31",
            "pattern": "đến mức",
            "priority": 89
        },
        {
            "id": "vi_b2_32",
            "pattern": "tùy theo",
            "priority": 92
        },
        {
            "id": "vi_b2_32",
            "pattern": "tùy thuộc vào",
            "priority": 94
        },
        {
            "id": "vi_b2_33",
            "pattern": "trái ngược với",
            "priority": 94
        },
        {
            "id": "vi_b2_35",
            "pattern": "nhờ vào",
            "priority": 91
        },
        {
            "id": "vi_b2_36",
            "pattern": "chủ yếu là",
            "priority": 92
        },
        {
            "id": "vi_b2_07",
            "pattern": "nhờ có",
            "priority": 90
        },
        {
            "id": "vi_b2_08",
            "pattern": "so với",
            "priority": 89
        },
        {
            "id": "vi_b2_09",
            "pattern": "dựa trên",
            "priority": 90
        },
        {
            "id": "vi_b2_10",
            "pattern": "miễn là",
            "priority": 90
        },
        {
            "id": "vi_b2_11",
            "pattern": "ngày càng",
            "priority": 89
        },
        {
            "id": "vi_b2_13",
            "pattern": "tóm lại",
            "priority": 89
        },
        {
            "id": "vi_b2_14",
            "pattern": "huống chi",
            "priority": 90
        },
        {
            "id": "vi_b1_11",
            "pattern": "thậm chí",
            "priority": 90
        },
        {
            "id": "vi_b1_12",
            "pattern": "dần dần",
            "priority": 89
        },
        {
            "id": "vi_b1_14",
            "pattern": "nhất là",
            "priority": 89
        },
        {
            "id": "vi_b1_15",
            "pattern": "ít nhất",
            "priority": 89
        },
        {
            "id": "vi_b1_16",
            "pattern": "vô tình",
            "priority": 89
        },
        {
            "id": "vi_b1_20",
            "pattern": "càng ngày càng",
            "priority": 94
        },
        {
            "id": "vi_b1_22",
            "pattern": "suýt nữa thì",
            "priority": 95
        },
        {
            "id": "vi_b1_23",
            "pattern": "lẽ ra nên",
            "priority": 95
        },
        {
            "id": "vi_b1_23",
            "pattern": "lẽ ra",
            "priority": 90
        },
        {
            "id": "vi_b1_24",
            "pattern": "hóa ra là",
            "priority": 93
        },
        {
            "id": "vi_b1_24",
            "pattern": "hóa ra",
            "priority": 89
        },
        {
            "id": "vi_b1_25",
            "pattern": "thảo nào",
            "priority": 92
        },
        {
            "id": "vi_b1_25",
            "pattern": "hèn gì",
            "priority": 92
        },
        {
            "id": "vi_b1_28",
            "pattern": "trừ khi",
            "priority": 91
        },
        {
            "id": "vi_b1_29",
            "pattern": "nhân tiện",
            "priority": 91
        },
        {
            "id": "vi_b1_30",
            "pattern": "hình như",
            "priority": 89
        },
        {
            "id": "vi_b1_30",
            "pattern": "có vẻ như",
            "priority": 92
        },
        {
            "id": "vi_b1_31",
            "pattern": "chẳng qua là",
            "priority": 94
        },
        {
            "id": "vi_b1_32",
            "pattern": "vậy mà",
            "priority": 89
        },
        {
            "id": "vi_b1_32",
            "pattern": "thế mà",
            "priority": 89
        },
        {
            "id": "vi_b1_33",
            "pattern": "chứ không phải",
            "priority": 95
        },
        {
            "id": "vi_b1_37",
            "pattern": "thế nên",
            "priority": 90
        },
        {
            "id": "vi_b1_37",
            "pattern": "vậy nên",
            "priority": 90
        },
        {
            "id": "vi_b1_38",
            "pattern": "dù sao thì",
            "priority": 92
        },
        {
            "id": "vi_b1_39",
            "pattern": "có khi",
            "priority": 89
        },
        {
            "id": "vi_b1_40",
            "pattern": "nghe nói",
            "priority": 90
        },
        {
            "id": "vi_b1_41",
            "pattern": "tưởng là",
            "priority": 90
        },
        {
            "id": "vi_b1_42",
            "pattern": "kiểu như",
            "priority": 89
        },
        {
            "id": "vi_b1_43",
            "pattern": "chắc là",
            "priority": 89
        },
        {
            "id": "vi_b1_44",
            "pattern": "hầu hết",
            "priority": 90
        },
        {
            "id": "vi_b1_17",
            "pattern": "làm cho",
            "priority": 87
        },
        {
            "id": "vi_b1_18",
            "pattern": "khiến cho",
            "priority": 90
        },
        {
            "id": "vi_b1_08",
            "pattern": "thay vì",
            "priority": 89
        },
        {
            "id": "vi_b1_09",
            "pattern": "ngay khi",
            "priority": 89
        },
        {
            "id": "vi_b1_10",
            "pattern": "ngoài ra",
            "priority": 89
        },
        {
            "id": "vi_a2_26",
            "pattern": "đã từng",
            "priority": 91
        },
        {
            "id": "vi_a2_27",
            "pattern": "vừa mới",
            "priority": 90
        },
        {
            "id": "vi_a2_28",
            "pattern": "vẫn còn",
            "priority": 89
        },
        {
            "id": "vi_a2_35",
            "pattern": "mà lại",
            "priority": 88
        },
        {
            "id": "vi_a2_37",
            "pattern": "tại vì",
            "priority": 89
        },
        {
            "id": "vi_a2_38",
            "pattern": "cho nên",
            "priority": 89
        },
        {
            "id": "vi_a2_39",
            "pattern": "thật ra",
            "priority": 89
        },
        {
            "id": "vi_a2_39",
            "pattern": "thực ra",
            "priority": 89
        },
        {
            "id": "vi_a2_40",
            "pattern": "nói chung",
            "priority": 89
        },
        {
            "id": "vi_a2_11",
            "pattern": "trước khi",
            "priority": 87
        },
        {
            "id": "vi_a2_12",
            "pattern": "sau khi",
            "priority": 87
        },
        {
            "id": "vi_a2_13",
            "pattern": "giống như",
            "priority": 87
        },
        {
            "id": "vi_a2_07",
            "pattern": "chưa bao giờ",
            "priority": 92
        },
        {
            "id": "vi_a2_17",
            "pattern": "ra",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_18",
            "pattern": "vào",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_18",
            "pattern": "vô",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_19",
            "pattern": "lên",
            "requiredPrevPos": [
                "Verb",
                "Adjective"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_19",
            "pattern": "xuống",
            "requiredPrevPos": [
                "Verb",
                "Adjective"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_20",
            "pattern": "lại",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_21",
            "pattern": "đi",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 80
        },
        {
            "id": "vi_a2_23",
            "pattern": "được",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 83
        },
        {
            "id": "vi_a2_24",
            "pattern": "xong",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 84
        },
        {
            "id": "vi_a2_25",
            "pattern": "mất",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a2_25",
            "pattern": "hết",
            "requiredPrevPos": [
                "Verb"
            ],
            "priority": 82
        },
        {
            "id": "vi_a1_17",
            "pattern": "cái",
            "requiredNextPos": [
                "Noun"
            ],
            "excludePrevTokens": [
                "của",
                "con"
            ],
            "priority": 81
        },
        {
            "id": "vi_a1_18",
            "pattern": "con",
            "requiredNextPos": [
                "Noun"
            ],
            "priority": 81
        },
        {
            "id": "vi_a1_19",
            "pattern": "chiếc",
            "requiredNextPos": [
                "Noun"
            ],
            "priority": 82
        },
        {
            "id": "vi_a1_19",
            "pattern": "cuốn",
            "requiredNextPos": [
                "Noun"
            ],
            "priority": 82
        },
        {
            "id": "vi_a1_19",
            "pattern": "quyển",
            "requiredNextPos": [
                "Noun"
            ],
            "priority": 82
        },
        {
            "id": "vi_a1_23",
            "pattern": "phải không",
            "questionEnd": true,
            "priority": 92
        },
        {
            "id": "vi_a1_23",
            "pattern": "đúng không",
            "questionEnd": true,
            "priority": 92
        },
        {
            "id": "vi_a1_21",
            "pattern": "không",
            "questionEnd": true,
            "requiredPrevPos": [
                "Verb",
                "Adjective",
                "Noun",
                "Pronoun",
                "Determiner",
                "Adverb",
                "Auxiliary"
            ],
            "excludePrevTokens": [
                "cũng",
                "vẫn",
                "thì",
                "nói",
                "trả lời",
                "bằng"
            ],
            "priority": 84
        },
        {
            "id": "vi_a1_22",
            "pattern": "chưa",
            "questionEnd": true,
            "requiredPrevPos": [
                "Verb",
                "Adjective",
                "Noun",
                "Pronoun",
                "Determiner",
                "Adverb",
                "Auxiliary"
            ],
            "excludePrevTokens": [
                "cũng",
                "vẫn",
                "thì"
            ],
            "priority": 85
        },
        {
            "id": "vi_a1_34",
            "pattern": "à",
            "questionEnd": true,
            "requiredPrevPos": [
                "Verb",
                "Adjective",
                "Noun",
                "Pronoun",
                "Adverb",
                "Particle"
            ],
            "priority": 86
        },
        {
            "id": "vi_a1_34",
            "pattern": "hả",
            "questionEnd": true,
            "requiredPrevPos": [
                "Verb",
                "Adjective",
                "Noun",
                "Pronoun",
                "Adverb",
                "Particle"
            ],
            "priority": 86
        },
        {
            "id": "vi_a1_24",
            "pattern": "ạ",
            "sentenceEnd": true,
            "priority": 88
        },
        {
            "id": "vi_a1_25",
            "pattern": "nhé",
            "sentenceEnd": true,
            "priority": 87
        },
        {
            "id": "vi_a1_25",
            "pattern": "nha",
            "sentenceEnd": true,
            "priority": 87
        },
        {
            "id": "vi_a1_33",
            "pattern": "rồi",
            "sentenceEnd": true,
            "requiredPrevPos": [
                "Verb",
                "Adjective",
                "Noun",
                "Pronoun",
                "Adverb"
            ],
            "priority": 83
        },
        {
            "id": "vi_a2_29",
            "pattern": "nhỉ",
            "sentenceEnd": true,
            "priority": 87
        },
        {
            "id": "vi_a2_30",
            "pattern": "đấy",
            "sentenceEnd": true,
            "excludePrevTokens": [
                "ở",
                "tại",
                "cái",
                "người",
                "nơi",
                "chỗ",
                "từ",
                "đến",
                "về"
            ],
            "priority": 85
        },
        {
            "id": "vi_a2_31",
            "pattern": "cơ mà",
            "sentenceEnd": true,
            "priority": 90
        },
        {
            "id": "vi_a2_32",
            "pattern": "chứ",
            "sentenceEnd": true,
            "priority": 86
        },
        {
            "id": "vi_a1_02",
            "pattern": "không phải",
            "priority": 88
        },
        {
            "id": "vi_a1_07",
            "pattern": "có thể",
            "priority": 83
        },
        {
            "id": "vi_a1_13",
            "pattern": "bao nhiêu",
            "priority": 84
        },
        {
            "id": "vi_a1_14",
            "pattern": "tại sao",
            "priority": 84
        },
        {
            "id": "vi_a1_15",
            "pattern": "như thế nào",
            "priority": 87
        }
    ],
    "templates": [
        {
            "id": "vi_a1_04",
            "priority": 82,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "đang",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a1_05",
            "priority": 81,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "đã",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a1_06",
            "priority": 81,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "sẽ",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a2_04",
            "priority": 84,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "sắp",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a1_28",
            "priority": 83,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "định",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a2_41",
            "priority": 86,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "đừng",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a2_42",
            "priority": 86,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "hãy",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a2_03",
            "priority": 86,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "bị",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "noun",
                    "min": 0,
                    "max": 1,
                    "bind": false
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a2_02",
            "priority": 85,
            "anchorSlot": 0,
            "excludePrevPos": [
                "verb"
            ],
            "slots": [
                {
                    "op": "surf",
                    "val": "được",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "noun",
                    "min": 0,
                    "max": 1,
                    "bind": false
                },
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_c1_09",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "trởnên",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_c1_09",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "trở",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "nên",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_c1_10",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "trởthành",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "noun",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_c1_10",
            "priority": 91,
            "anchorSlot": 0,
            "slots": [
                {
                    "op": "surf",
                    "val": "trở",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "thành",
                    "bind": true
                },
                {
                    "op": "pos",
                    "pos": "noun",
                    "bind": false
                }
            ]
        },
        {
            "id": "vi_a1_11",
            "priority": 82,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                },
                {
                    "op": "surf",
                    "val": "hơn",
                    "bind": true
                }
            ]
        },
        {
            "id": "vi_a1_12",
            "priority": 82,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "pos",
                    "pos": "adj",
                    "bind": false
                },
                {
                    "op": "surf",
                    "val": "nhất",
                    "bind": true
                }
            ]
        },
        {
            "id": "vi_b2_18",
            "priority": 94,
            "anchorSlot": 1,
            "slots": [
                {
                    "op": "pos",
                    "pos": "verb",
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "đi",
                    "bind": true
                },
                {
                    "op": "sameToken",
                    "refSlot": 0,
                    "bind": true
                },
                {
                    "op": "surf",
                    "val": "lại",
                    "bind": true
                }
            ]
        }
    ],
    "splitRules": [
        {
            "id": "vi_a2_09",
            "left": "vì",
            "right": "nên",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 89
        },
        {
            "id": "vi_a2_09",
            "left": "bởi vì",
            "right": "nên",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "priority": 92
        },
        {
            "id": "vi_b2_24",
            "left": "do",
            "right": "nên mới",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "priority": 94
        },
        {
            "id": "vi_b1_35",
            "left": "nếu",
            "right": "thì",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 89
        },
        {
            "id": "vi_b1_01",
            "left": "mặc dù",
            "right": "nhưng mà",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 93
        },
        {
            "id": "vi_b1_01",
            "left": "mặc dù",
            "right": "nhưng",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 92
        },
        {
            "id": "vi_b1_02",
            "left": "tuy",
            "right": "nhưng mà",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "priority": 91
        },
        {
            "id": "vi_b1_02",
            "left": "tuy",
            "right": "nhưng",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "priority": 90
        },
        {
            "id": "vi_b2_03",
            "left": "dù",
            "right": "vẫn",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 91
        },
        {
            "id": "vi_b2_34",
            "left": "cho dù",
            "right": "đi nữa",
            "maxSpanChars": 90,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 94
        },
        {
            "id": "vi_b1_34",
            "left": "không những",
            "right": "mà còn",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 95
        },
        {
            "id": "vi_b1_34",
            "left": "không chỉ",
            "right": "mà còn",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 95
        },
        {
            "id": "vi_b1_36",
            "left": "vừa",
            "right": "vừa",
            "maxSpanChars": 60,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 90
        },
        {
            "id": "vi_b2_29",
            "left": "vừa mới",
            "right": "đã",
            "maxSpanChars": 75,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 93
        },
        {
            "id": "vi_b1_04",
            "left": "vừa",
            "right": "đã",
            "maxSpanChars": 70,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 89
        },
        {
            "id": "vi_b2_30",
            "left": "chưa",
            "right": "đã",
            "maxSpanChars": 70,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 90
        },
        {
            "id": "vi_b1_21",
            "left": "càng",
            "right": "càng",
            "maxSpanChars": 65,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 91
        },
        {
            "id": "vi_b1_26",
            "left": "thà",
            "right": "còn hơn",
            "maxSpanChars": 80,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 94
        },
        {
            "id": "vi_b2_23",
            "left": "nhờ có",
            "right": "mới",
            "maxSpanChars": 85,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 94
        },
        {
            "id": "vi_b2_01",
            "left": "chỉ cần",
            "right": "là",
            "maxSpanChars": 75,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 91
        },
        {
            "id": "vi_b2_02",
            "left": "chỉ khi",
            "right": "mới",
            "maxSpanChars": 80,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 93
        },
        {
            "id": "vi_c1_20",
            "left": "một mặt",
            "right": "mặt khác",
            "maxSpanChars": 110,
            "sameClauseOnly": false,
            "priority": 95
        },
        {
            "id": "vi_c2_09",
            "left": "lấy",
            "right": "làm trọng",
            "maxSpanChars": 65,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 96
        },
        {
            "id": "vi_c2_10",
            "left": "một khi đã",
            "right": "thì ắt",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 97
        },
        {
            "id": "vi_c2_02",
            "left": "há chẳng phải",
            "right": "sao",
            "maxSpanChars": 100,
            "sameClauseOnly": true,
            "priority": 97
        },
        {
            "id": "vi_c2_03",
            "left": "chẳng qua chỉ là",
            "right": "mà thôi",
            "maxSpanChars": 95,
            "sameClauseOnly": true,
            "priority": 97
        },
        {
            "id": "vi_b2_16",
            "left": "không",
            "right": "cũng không",
            "maxSpanChars": 70,
            "sameClauseOnly": true,
            "requireMiddleWords": true,
            "priority": 88
        },
        {
            "id": "vi_b1_45",
            "left": "không",
            "right": "đâu",
            "maxSpanChars": 45,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 89
        },
        {
            "id": "vi_b2_37",
            "left": "cứ",
            "right": "đi",
            "maxSpanChars": 40,
            "sameClauseOnly": true,
            "forbidComma": true,
            "requireMiddleWords": true,
            "priority": 89
        }
    ],
    "legacyPatternAliases": {
        "... không? (Câu hỏi có/không)": "vi_a1_21",
        "... chưa? (Câu hỏi đã xảy ra chưa)": "vi_a1_22",
        "... ạ (Tiểu từ lễ phép)": "vi_a1_24",
        "... nhé / nha (Gợi ý thân mật)": "vi_a1_25",
        "có + Danh từ (Sở hữu & Tồn tại)": "vi_a1_27",
        "không vs. chưa (Phủ định)": "vi_a1_30",
        "nào? / gì? / đâu? / ai? (Từ để hỏi tại chỗ)": "vi_a1_32",
        "Động từ + ra (Bổ ngữ hướng ra / phát hiện)": "vi_a2_17",
        "Động từ + vào / vô (Hướng vào trong / tham gia)": "vi_a2_18",
        "Động từ + lên / xuống (Tăng giảm & hướng trên dưới)": "vi_a2_19",
        "Động từ + lại (Lặp lại / giữ lại / phản hồi)": "vi_a2_20",
        "Động từ + đi (Rời xa / tiêu biến / thúc giục)": "vi_a2_21",
        "Động từ + về / qua / sang (Về gốc / vượt qua / chuyển sang)": "vi_a2_22",
        "Động từ + được (Đạt được / có khả năng làm xong)": "vi_a2_23",
        "Động từ + xong (Hoàn tất dứt điểm)": "vi_a2_24",
        "Động từ + mất / hết (Mất mát & Cạn sạch)": "vi_a2_25",
        "mới + Động từ (Vừa mới / Chỉ đến lúc đó mới)": "vi_a2_27",
        "... nhỉ (Tìm sự đồng cảm)": "vi_a2_29",
        "... đấy / đó (Nhấn mạnh thông báo hoặc nhắc nhẹ)": "vi_a2_30",
        "... cơ mà / mà (Giải thích hoặc phản bác nhẹ)": "vi_a2_31",
        "... chứ (Khẳng định hiển nhiên / Khác biệt kỳ vọng)": "vi_a2_32",
        "hơn / nhất (So sánh hơn và nhất)": "vi_a2_33",
        "giống / khác (+ với) (So sánh tương đồng & khác biệt)": "vi_a2_34",
        "mà lại (Tương phản gây ngạc nhiên nhẹ)": "vi_a2_35",
        "để + Động từ / Mệnh đề (Mục đích)": "vi_a2_36",
        "càng ... càng ... (Tương quan tỷ lệ)": "vi_b1_21",
        "suýt nữa thì (Thoát trong gang tấc)": "vi_b1_22",
        "lẽ ra (nên) (Hối tiếc hoặc trách nhẹ việc đã qua)": "vi_b1_23",
        "hóa ra (là) (Phát hiện sự thật ngược kỳ vọng)": "vi_b1_24",
        "thảo nào / hèn gì (Bảo sao / Hèn chi)": "vi_b1_25",
        "thà ... còn hơn ... (Thà chọn ít dở hơn)": "vi_b1_26",
        "miễn là + Mệnh đề (Điều kiện tối thiểu)": "vi_b1_27",
        "trừ khi + Mệnh đề (Ngoại lệ duy nhất)": "vi_b1_28",
        "nhân tiện (Tận dụng dịp sẵn có)": "vi_b1_29",
        "hình như / có vẻ như (Phỏng đoán nhẹ)": "vi_b1_30",
        "chẳng qua là (Chỉ đơn giản là... chứ không gì to tát)": "vi_b1_31",
        "vậy mà / thế mà (Ngược lại hoàn toàn kỳ vọng)": "vi_b1_32",
        "... chứ không phải ... (Đính chính rõ A, không phải B)": "vi_b1_33",
        "không những ... mà còn ... (Không chỉ... mà còn)": "vi_b1_34",
        "nếu ... thì ... (Điều kiện & Kết quả)": "vi_b1_35",
        "vừa ... vừa ... (Song song hai hành động/tính chất)": "vi_b1_36",
        "làm gì có / làm sao mà (Phản bác hùng biện)": "vi_b2_19",
        "đâu có + Động/Tính từ (Phủ nhận nhẹ nhàng tự nhiên)": "vi_b2_20",
        "chẳng lẽ lại (Nghi vấn ngạc nhiên không tin nổi)": "vi_b2_21",
        "bất chấp (Vượt qua / Không màng trở ngại)": "vi_b2_22",
        "nhờ có ... mới ... (Ghi công nhân tố quyết định)": "vi_b2_23",
        "do / bởi vì ... nên mới ... (Chuỗi nhân quả nhấn mạnh)": "vi_b2_24",
        "nói gì thì nói (Chốt vấn đề cốt lõi)": "vi_b2_25",
        "xét cho cùng (Suy cho cùng / Đánh giá tổng thể)": "vi_b2_26",
        "trước sau gì cũng (Chắc chắn không sớm thì muộn)": "vi_b2_27",
        "chỉ tại (Đổ lỗi trực tiếp cho một lý do duy nhất)": "vi_b2_28",
        "vừa mới ... đã ... (Liên tiếp nhanh chóng / Quá sớm)": "vi_b2_29",
        "chưa ... đã ... (Vội vàng / Sớm hơn trình tự)": "vi_b2_30",
        "đến mức (mà) (Mức độ cực điểm dẫn đến kết quả)": "vi_b2_31",
        "tùy theo / tùy thuộc vào (Phụ thuộc điều kiện biến đổi)": "vi_b2_32",
        "trái ngược với (Đối lập trực diện)": "vi_b2_33",
        "có ... đi nữa thì ... cũng (Nhượng bộ giả định cực đại)": "vi_b2_34",
        "xét về phương diện (Phân tích theo góc độ chuyên biệt)": "vi_c1_17",
        "không ngoại trừ khả năng (Giữ lại giả thiết có thể xảy ra)": "vi_c1_18",
        "về bản chất (Bản chất cốt lõi đằng sau hình thức)": "vi_c1_19",
        "một mặt ... mặt khác ... (Cân bằng hai chiều phân tích)": "vi_c1_20",
        "căn cứ vào / dựa trên (Lập luận có cơ sở chứng cứ)": "vi_c1_21",
        "đứng trên góc độ (Đặt mình vào góc nhìn phân tích)": "vi_c1_22",
        "kéo theo hệ lụy (Chuỗi tác động dây chuyền tiêu cực)": "vi_c1_23",
        "góp phần không nhỏ (Đóng góp đáng kể bằng lối nói giảm)": "vi_c1_24",
        "tuy nhiên vẫn phải thừa nhận (Nhượng bộ công bằng)": "vi_c1_25",
        "làm dấy lên lo ngại (Gây ra làn sóng băn khoăn)": "vi_c1_26",
        "âu cũng là (Triết lý đón nhận nhẹ lòng)": "vi_c2_01",
        "há chẳng phải ... sao (Hùng biện tu từ cổ điển)": "vi_c2_02",
        "chẳng qua chỉ là ... mà thôi (Thu hẹp bản chất vấn đề)": "vi_c2_03",
        "thiết nghĩ (Khiêm tốn trình bày chính kiến)": "vi_c2_04",
        "khó lòng (mà) (Tế nhị nói điều gần như bất khả)": "vi_c2_05",
        "dẫn tới hệ quả tất yếu (Tính tất yếu logic)": "vi_c2_06",
        "nếu không muốn nói là (Đẩy nhận định lên nấc cao hơn)": "vi_c2_07",
        "dù muốn dù không (Không tránh khỏi dù có thích hay không)": "vi_c2_08",
        "lấy ... làm trọng (Đặt giá trị cốt lõi lên hàng đầu)": "vi_c2_09",
        "một khi đã ... thì ắt ... (Điều kiện tất định trang trọng)": "vi_c2_10",
        "không khỏi + Động từ cảm xúc (Không ngăn được xúc động)": "vi_c2_11",
        "vô hình trung (Vô tình nhưng tạo hiệu ứng lớn)": "vi_c2_12",
        "nhất thiết phải (Bắt buộc tuyệt đối không thể thiếu)": "vi_c2_13",
        "tựu trung lại (Gom gọn toàn bộ luận điểm)": "vi_c2_14",
        "biết bao nhiêu mà kể (Cảm thán không sao đong đếm hết)": "vi_c2_15",
        "thử hỏi (Đặt vấn đề chất vấn sắc bén)": "vi_c2_16"
    }
};

export const GRAMMAR_RULES_BY_LANG = {
    en: EN_GRAMMAR_RULES,
    vi: VI_GRAMMAR_RULES
};
