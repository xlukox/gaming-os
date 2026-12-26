import { describe, expect, it } from 'vitest';
import { formatSize } from './size';

const GB = 1024 ** 3;

describe('formatSize', () => {
  it('shows whole gigabytes, terabytes with one decimal and small games with a decimal', () => {
    expect(formatSize(182 * GB, 'en')).toBe('182 GB');
    expect(formatSize(2000 * GB, 'sk')).toBe('2 TB');
    expect(formatSize(1900 * GB, 'sk')).toBe('1,9 TB');
    expect(formatSize(0.4 * GB, 'en')).toBe('0.4 GB');
  });
});
