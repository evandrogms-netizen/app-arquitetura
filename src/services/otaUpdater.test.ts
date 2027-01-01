import { describe, expect, it } from 'vitest';
import { isNewerVersion } from './otaUpdater';

describe('otaUpdater — isNewerVersion', () => {
  it('detecta quando a versão remota é mais nova', () => {
    expect(isNewerVersion('1.0.0', '1.0.1')).toBe(true);
    expect(isNewerVersion('1.0.9', '1.1.0')).toBe(true);
    expect(isNewerVersion('1.9.9', '2.0.0')).toBe(true);
    expect(isNewerVersion('1.0.2', '1.0.10')).toBe(true);
    expect(isNewerVersion('1.0', '1.0.1')).toBe(true);
    expect(isNewerVersion('v1.0.0', 'v1.0.2')).toBe(true);
  });

  it('retorna false quando as versões são iguais', () => {
    expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false);
    expect(isNewerVersion('1.2', '1.2.0')).toBe(false);
    expect(isNewerVersion('v1.0.5', '1.0.5')).toBe(false);
  });

  it('retorna false quando a versão remota é mais antiga', () => {
    expect(isNewerVersion('1.0.2', '1.0.1')).toBe(false);
    expect(isNewerVersion('1.2.0', '1.1.9')).toBe(false);
    expect(isNewerVersion('2.0.0', '1.9.9')).toBe(false);
  });

  it('retorna false para strings inválidas ou vazias', () => {
    expect(isNewerVersion('', '1.0.1')).toBe(false);
    expect(isNewerVersion('1.0.0', '')).toBe(false);
    expect(isNewerVersion('abc', '1.0.1')).toBe(false);
    expect(isNewerVersion('1.0.0', '1.0.beta')).toBe(false);
    expect(isNewerVersion('1.0.0.1', '1.0.0.2')).toBe(false);
  });
});
