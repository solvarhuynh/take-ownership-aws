import { formatMoney } from '../format';

interface MoneyProps {
  amount: number;
  className?: string;
  testId?: string;
}

export function Money({ amount, className = '', testId }: MoneyProps) {
  return (
    <span className={`mono ${className}`.trim()} data-testid={testId}>
      {formatMoney(amount)}
    </span>
  );
}
