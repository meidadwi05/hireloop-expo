import {getIntroLayoutMetrics, getIntroUsableHeight} from '../intro-layout';

describe('responsive metrics onboarding', () => {
  it.each([
    [320, 568],
    [360, 640],
    [390, 844],
    [412, 915],
    [430, 932],
    [440, 956],
  ])('menjaga ukuran dalam batas aman pada viewport %ix%i', (width, height) => {
    const metrics = getIntroLayoutMetrics(width, height);

    expect(metrics.horizontalPadding).toBeGreaterThanOrEqual(18);
    expect(metrics.horizontalPadding).toBeLessThanOrEqual(38);
    expect(metrics.heroHeight).toBeGreaterThanOrEqual(168);
    expect(metrics.heroHeight).toBeLessThanOrEqual(440);
    expect(metrics.heroWidth).toBeGreaterThanOrEqual(300);
    expect(metrics.heroWidth).toBeLessThanOrEqual(Math.min(width, 480));
    expect(metrics.heroCopyGap).toBeGreaterThanOrEqual(16);
    expect(metrics.heroCopyGap).toBeLessThanOrEqual(24);
    expect(metrics.heroTopOffset).toBeGreaterThanOrEqual(0);
    expect(metrics.heroTopOffset).toBeLessThanOrEqual(4);
    expect(metrics.titleFontSize).toBeGreaterThanOrEqual(24);
    expect(metrics.titleFontSize).toBeLessThanOrEqual(36);
    expect(metrics.bodyFontSize).toBeGreaterThanOrEqual(13);
    expect(metrics.buttonHeight).toBeGreaterThanOrEqual(48);
    expect(metrics.buttonTopGap).toBeGreaterThanOrEqual(20);
    expect(metrics.buttonTopGap).toBeLessThanOrEqual(28);
    expect(metrics.indicatorDotSize).toBeGreaterThanOrEqual(7);
  });

  it('menjaga copy, indikator, dan tombol tetap rapat pada layar tinggi', () => {
    const tall = getIntroLayoutMetrics(430, 1024);

    expect(tall.sectionGap).toBeLessThanOrEqual(10);
    expect(tall.buttonTopGap).toBe(28);
    expect(tall.indicatorGap + tall.buttonTopGap).toBeLessThanOrEqual(38);
  });

  it('memperkecil hero lebih dahulu pada layar pendek', () => {
    const short = getIntroLayoutMetrics(360, 568);
    const tall = getIntroLayoutMetrics(360, 844);

    expect(short.heroHeight).toBeLessThan(tall.heroHeight);
    expect(short.heroCopyGap).toBeLessThan(tall.heroCopyGap);
    expect(short.heroTopOffset).toBeLessThan(tall.heroTopOffset);
    expect(short.titleFontSize).toBeGreaterThanOrEqual(24);
    expect(short.buttonHeight).toBeLessThan(tall.buttonHeight);
  });

  it('mengurangi tinggi viewport dengan safe area perangkat', () => {
    expect(getIntroUsableHeight(844, 44, 34)).toBe(766);
    expect(getIntroUsableHeight(500, 44, 34)).toBe(480);
  });

  it('membatasi lebar konten pada tablet tanpa membesarkan ilustrasi berlebihan', () => {
    const tablet = getIntroLayoutMetrics(834, 1194);

    expect(tablet.contentMaxWidth).toBe(480);
    expect(tablet.heroWidth).toBe(480);
    expect(tablet.heroHeight).toBeLessThanOrEqual(440);
  });
});
