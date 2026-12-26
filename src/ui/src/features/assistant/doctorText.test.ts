import { describe, expect, it } from 'vitest';
import type { DoctorRuleId } from '../../contracts/api';
import { translate, dicts } from '../../shell/i18n';
import { codeText, findingText } from './doctorText';

describe('doctorText', () => {
  it('explains known error codes and shows unknown ones as hex', () => {
    expect(codeText('c0000005')).toEqual(['assistant.code.c0000005']);
    expect(codeText('deadbeef')).toEqual(['assistant.code.other', { code: '0xdeadbeef' }]);
  });

  it('has a title, why and what to do for every rule in both languages', () => {
    const rules: DoctorRuleId[] = ['gpu-driver-old', 'gpu-driver-crash', 'low-disk', 'same-module', 'hang',
      'smart-app-control', 'missing-file', 'bad-image', 'controlled-folder', 'verify-files'];
    for (const rule of rules)
      for (const part of ['title', 'why', 'todo'] as const)
        for (const lang of ['sk', 'en'] as const) {
          const [key] = findingText({ rule, detail: null, fix: null }, part);
          expect(dicts[lang][key], `${lang} ${key}`).toBeTruthy();
        }
  });

  it('puts the file name into the text', () => {
    const [key, params] = findingText({ rule: 'missing-file', detail: 'MSVCP140.dll', fix: 'vcRuntime' }, 'title');
    expect(translate(dicts, 'sk', key, params)).toBe('Chýba súbor MSVCP140.dll');
  });
});
