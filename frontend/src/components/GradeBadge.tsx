import { useI18n } from '../context/LanguageContext';
import { getGradeMeaning } from '../format';
import type { GradeCode } from '../types';

interface GradeBadgeProps {
  grade: GradeCode;
  showMeaning?: boolean;
}

export function GradeBadge({ grade, showMeaning = false }: GradeBadgeProps) {
  const { lang } = useI18n();
  const meaning = getGradeMeaning(grade, lang);
  const label =
    lang === 'en'
      ? grade === 'Parts'
        ? 'Parts'
        : `Grade ${grade}`
      : grade === 'Parts'
        ? 'Linh kiện'
        : `Loại ${grade}`;

  return (
    <span
      className={`grade-badge grade-${grade}`}
      data-testid={`grade-badge-${grade}`}
    >
      {showMeaning ? `${label} · ${meaning}` : label}
    </span>
  );
}
