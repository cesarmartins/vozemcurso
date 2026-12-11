import { describe, expect, it } from 'vitest';
import { descreverDias } from './dias';

describe('descreverDias', () => {
  it('descreve os dias escolhidos', () => {
    expect(descreverDias([0, 1, 2, 3, 4, 5, 6])).toBe('todos os dias');
    expect(descreverDias([5, 1, 2, 3, 4])).toBe('seg a sex');
    expect(descreverDias([6, 0])).toBe('sáb e dom');
    expect(descreverDias([2, 3, 4, 5])).toBe('ter a sex');
    expect(descreverDias([1, 3, 5])).toBe('seg, qua e sex');
    expect(descreverDias([3])).toBe('qua');
  });
});
