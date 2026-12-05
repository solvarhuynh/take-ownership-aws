import { GRADE_MEANINGS } from '../format';
import type { GradeCode } from '../types';

interface GradeBadgeProps {
  grade: GradeCode;
  showMeaning?: boolean;
}

export function GradeBadge({ grade, showMeaning = false }: GradeBadgeProps) {
  const meaning = GRADE_MEANINGS[grade];
  const label = grade === 'Parts' ? 'Linh kiện' : `Loại ${grade}`;

  return (
    <span
      className={`grade-badge grade-${grade}`}
      data-testid={`grade-badge-${grade}`}
    >
      {showMeaning ? `${label} · ${meaning}` : label}
    </span>
  );
}
