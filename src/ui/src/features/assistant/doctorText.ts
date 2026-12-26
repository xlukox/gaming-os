import type { DoctorFindingDto } from '../../contracts/api';
import en from './locales/en.json';

type Text = [key: string, params?: Record<string, string>];

/** A Windows error code in plain words; codes without their own text are shown as "error code 0x…". */
export function codeText(code: string): Text {
  const key = `assistant.code.${code}`;
  return key in en ? [key] : ['assistant.code.other', { code: `0x${code}` }];
}

/** One text of a finding (title, why or what to do), with the finding's file name filled in. */
export function findingText(finding: DoctorFindingDto, part: 'title' | 'why' | 'todo'): Text {
  return [`assistant.rule.${finding.rule}.${part}`, { detail: finding.detail ?? '' }];
}
