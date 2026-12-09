import appConfig from '../../../app.json';

describe('konfigurasi splash native', () => {
  it('menggunakan background HireLoop dengan aset native minimal yang valid', () => {
    const splashPlugin = appConfig.expo.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');

    expect(splashPlugin).toEqual([
      'expo-splash-screen',
      {
        backgroundColor: '#050D49',
        image: './src/assets/splash-icon.png',
        imageWidth: 1,
      },
    ]);
  });
});
