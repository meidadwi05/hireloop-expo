import {buildJobShareUrl} from '../job-sharing';

describe('buildJobShareUrl', () => {
  it('builds the canonical landing URL with the vacancy source', () => {
    expect(buildJobShareUrl({shareCode: 'hash-value', source: 'project-lowongan'}))
      .toBe('https://hireloop.site/?job=hash-value&source=project-lowongan');
  });

  it('does not share a private route when the backend has not returned a share code', () => {
    expect(() => buildJobShareUrl({source: 'job-posting'}))
      .toThrow('Tautan lowongan belum tersedia');
  });
});
