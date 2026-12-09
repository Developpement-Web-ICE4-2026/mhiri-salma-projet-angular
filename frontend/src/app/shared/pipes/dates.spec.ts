import { DueLabelPipe, dueState } from './dates';

const inDays = (days: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

describe('dates', () => {
  const label = new DueLabelPipe();

  it('formule les échéances en français', () => {
    expect(label.transform(null)).toBe('Sans échéance');
    expect(label.transform(inDays(0))).toBe("Aujourd'hui");
    expect(label.transform(inDays(1))).toBe('Demain');
    expect(label.transform(inDays(-3))).toBe('3 j de retard');
    expect(label.transform(inDays(5))).toBe('Dans 5 j');
  });

  it('classe l’urgence d’une échéance', () => {
    expect(dueState(inDays(-1))).toBe('overdue');
    expect(dueState(inDays(-1), true)).toBe('later');
    expect(dueState(inDays(2))).toBe('soon');
    expect(dueState(null)).toBe('none');
  });
});
