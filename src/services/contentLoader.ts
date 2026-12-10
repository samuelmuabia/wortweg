import type {
  GrammarTerm,
  PlacementQuestion,
  UnitDefinition,
  VocabWord,
} from '../types/content';
import type { SkillsBundle } from '../types/skills';
import type { MockExamBundle } from '../types/exams';

export interface LoadedSyllabus {
  glossary: GrammarTerm[];
  placementQuestions: PlacementQuestion[];
  vocabA1: VocabWord[];
  vocabA2: VocabWord[];
  vocabB1: VocabWord[];
  allVocab: VocabWord[];
  unitsA1: UnitDefinition[];
  unitsA2: UnitDefinition[];
  unitsB1: UnitDefinition[];
  allUnits: UnitDefinition[];
  skillsA1: SkillsBundle;
  skillsA2: SkillsBundle;
  skillsB1: SkillsBundle;
  allSkills: SkillsBundle;
  mockExams: MockExamBundle;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url}: ${res.status}`);
  }
  return (await res.json()) as T;
}

let cachedPromise: Promise<LoadedSyllabus> | null = null;

export function clearSyllabusCache() {
  cachedPromise = null;
}

export async function loadSyllabus(): Promise<LoadedSyllabus> {
  if (!cachedPromise) {
    cachedPromise = Promise.all([
      fetchJson<GrammarTerm[]>('./content/glossary/grammar_terms.json'),
      fetchJson<PlacementQuestion[]>('./content/placement_test.json'),
      fetchJson<VocabWord[]>('./content/a1/vocab_a1.json'),
      fetchJson<VocabWord[]>('./content/a2/vocab_a2.json'),
      fetchJson<VocabWord[]>('./content/b1/vocab_b1.json'),
      fetchJson<UnitDefinition[]>('./content/a1/units_a1.json'),
      fetchJson<UnitDefinition[]>('./content/a2/units_a2.json'),
      fetchJson<UnitDefinition[]>('./content/b1/units_b1.json'),
      fetchJson<SkillsBundle>('./content/skills/skills_a1.json'),
      fetchJson<SkillsBundle>('./content/skills/skills_a2.json'),
      fetchJson<SkillsBundle>('./content/skills/skills_b1.json'),
      fetchJson<MockExamBundle>('./content/exams/mock_exams.json'),
    ]).then(
      ([
        glossary,
        placementQuestions,
        vocabA1,
        vocabA2,
        vocabB1,
        unitsA1,
        unitsA2,
        unitsB1,
        skillsA1,
        skillsA2,
        skillsB1,
        mockExams,
      ]) => ({
        glossary,
        placementQuestions,
        vocabA1,
        vocabA2,
        vocabB1,
        allVocab: [...vocabA1, ...vocabA2, ...vocabB1],
        unitsA1,
        unitsA2,
        unitsB1,
        allUnits: [...unitsA1, ...unitsA2, ...unitsB1],
        skillsA1,
        skillsA2,
        skillsB1,
        allSkills: {
          hoeren: [...skillsA1.hoeren, ...skillsA2.hoeren, ...skillsB1.hoeren],
          lesen: [...skillsA1.lesen, ...skillsA2.lesen, ...skillsB1.lesen],
          shadowing: [...skillsA1.shadowing, ...skillsA2.shadowing, ...skillsB1.shadowing],
          speakingCards: [
            ...skillsA1.speakingCards,
            ...skillsA2.speakingCards,
            ...skillsB1.speakingCards,
          ],
          schreiben: [...skillsA1.schreiben, ...skillsA2.schreiben, ...skillsB1.schreiben],
        },
        mockExams,
      })
    );
  }
  return cachedPromise;
}
