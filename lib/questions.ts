import { Segment } from './types';

export interface QuestionSlot {
  position: number;
  segment: Segment;
  question_number: number | null;
  sectionLabel: string;
  questionLabel: string;
  wagerHint: string;
}

const SECTIONS = [
  { segment: 'r1' as Segment, label: 'Round 1', count: 3, wagerHint: 'Wagers: 1, 3, 5' },
  { segment: 'r2' as Segment, label: 'Round 2', count: 3, wagerHint: 'Wagers: 1, 3, 5' },
  { segment: 'r3' as Segment, label: 'Round 3', count: 3, wagerHint: 'Wagers: 1, 3, 5' },
  { segment: 'halftime' as Segment, label: 'Halftime', count: 1, wagerHint: 'Partial credit: 0–6 pts' },
  { segment: 'r4' as Segment, label: 'Round 4', count: 3, wagerHint: 'Wagers: 2, 4, 6' },
  { segment: 'r5' as Segment, label: 'Round 5', count: 3, wagerHint: 'Wagers: 2, 4, 6' },
  { segment: 'r6' as Segment, label: 'Round 6', count: 3, wagerHint: 'Wagers: 2, 4, 6' },
  { segment: 'final' as Segment, label: 'Final Question', count: 1, wagerHint: 'All-or-nothing wager (up to min(15, current score))' },
];

export const QUESTION_SLOTS: QuestionSlot[] = (() => {
  const slots: QuestionSlot[] = [];
  let pos = 1;
  for (const s of SECTIONS) {
    for (let i = 0; i < s.count; i++) {
      slots.push({
        position: pos++,
        segment: s.segment,
        question_number: s.count > 1 ? i + 1 : null,
        sectionLabel: s.label,
        questionLabel: s.count > 1 ? `Question ${i + 1}` : s.label,
        wagerHint: s.wagerHint,
      });
    }
  }
  return slots;
})();
