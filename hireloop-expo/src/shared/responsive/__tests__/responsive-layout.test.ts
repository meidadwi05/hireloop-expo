import {
  getResponsiveLayout,
  getTwoColumnItemWidth,
  normalizeViewportWidth,
} from '../responsive-layout';

describe('responsive layout', () => {
  it('menormalisasi viewport invalid dan membatasi lebar konten', () => {
    expect(normalizeViewportWidth(Number.NaN)).toBe(390);
    expect(normalizeViewportWidth(200)).toBe(280);
    expect(normalizeViewportWidth(900)).toBe(720);
  });

  it('menentukan padding dan mode teks besar tanpa mengubah jumlah kolom', () => {
    expect(getResponsiveLayout(320, 1)).toMatchObject({
      compact: true,
      contentWidth: 292,
      horizontalPadding: 14,
      largeText: false,
      pageWidth: 320,
    });
    expect(getResponsiveLayout(390, 1.3)).toMatchObject({
      compact: false,
      contentWidth: 354,
      horizontalPadding: 18,
      largeText: true,
      pageWidth: 390,
    });
  });

  it('menghitung dua kolom dengan lebar piksel yang identik', () => {
    expect(getTwoColumnItemWidth(292, 8)).toBe(142);
    expect(getTwoColumnItemWidth(350, 10)).toBe(170);
    expect(getTwoColumnItemWidth(672, 10)).toBe(331);
  });
});

