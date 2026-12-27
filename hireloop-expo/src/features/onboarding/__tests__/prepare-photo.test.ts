import {Platform} from 'react-native';

import {photoUploadError, preparePhoto} from '../prepare-photo';

const mockEncode = jest.fn();
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: (...args: unknown[]) => mockEncode(...args),
  SaveFormat: {JPEG: 'jpeg'},
}));
jest.mock('expo-file-system', () => ({
  File: class {size = 500 * 1024;},
}));

const photo = {uri: 'file:///test.png', mimeType: 'image/png', width: 4000, height: 3000, fileSize: 7 * 1024 * 1024};

beforeEach(() => {
  mockEncode.mockReset().mockResolvedValue({uri: 'file:///encoded.jpg'});
});

it.each(['ktp', 'avatar'] as const)('menolak %s lebih dari 7 MB sebelum kompresi', async target => {
  await expect(preparePhoto({...photo, fileSize: photo.fileSize + 1}, target)).rejects.toThrow(target === 'ktp' ? 'Ukuran file KTP maksimal 7MB' : 'Ukuran foto maksimal 7MB');
  expect(mockEncode).not.toHaveBeenCalled();
});

it.each(['ktp', 'avatar'] as const)('mengompresi %s tepat 7 MB tanpa memotong gambar', async target => {
  const result = await preparePhoto(photo, target);
  expect(mockEncode).toHaveBeenCalledWith(photo.uri, [{resize: {width: target === 'ktp' ? 2400 : 1280}}], expect.anything());
  expect(result).toMatchObject({uri: 'file:///encoded.jpg', mimeType: 'image/jpeg'});
});

it('melewati WebP kecil dan menolak format lain', async () => {
  await expect(preparePhoto({...photo, fileSize: 1000, mimeType: 'image/webp'}, 'ktp')).resolves.toMatchObject({uri: photo.uri});
  await expect(preparePhoto({...photo, mimeType: 'image/gif'}, 'avatar')).rejects.toThrow('File harus berupa gambar (JPG, PNG, atau WEBP)');
  await expect(preparePhoto({...photo, mimeType: 'image/gif'}, 'ktp')).rejects.toThrow('File KTP harus berupa gambar (JPG, PNG, atau WEBP)');
  expect(mockEncode).not.toHaveBeenCalled();
});

it('mempertahankan berkas valid saat kompresi gagal', async () => {
  mockEncode.mockRejectedValueOnce(new Error('encode'));
  await expect(preparePhoto(photo, 'ktp')).resolves.toMatchObject({uri: photo.uri});
});

it('menggunakan berkas hasil kompresi di PWA', async () => {
  const os = Platform.OS;
  const previousFetch = globalThis.fetch;
  const encoded = {size: 500000, type: 'image/jpeg'};
  try {
    Object.assign(Platform, {OS: 'web'});
    globalThis.fetch = jest.fn().mockResolvedValue({blob: async () => encoded});
    const file = {size: photo.fileSize, type: photo.mimeType} as File;
    const result = await preparePhoto({...photo, file}, 'avatar');
    expect(globalThis.fetch).toHaveBeenCalledWith('file:///encoded.jpg');
    expect(result.file).toBe(encoded);
  } finally {
    globalThis.fetch = previousFetch;
    Object.assign(Platform, {OS: os});
  }
});

it.each(['ktp', 'avatar'] as const)('mengutamakan pesan server untuk %s', target => {
  expect(photoUploadError(target, {response: {data: {message: 'Silakan coba lagi.'}}})).toBe('Silakan coba lagi.');
});

it('menampilkan pesan produksi jika server tidak memberikan pesan', () => {
  expect(photoUploadError('ktp', {})).toBe('Foto KTP Tidak Valid: NIK tidak terbaca atau sudah terdaftar. Harap unggah foto yang jelas dan tidak tertutup.');
  expect(photoUploadError('avatar', new Error())).toBe('Gagal mengunggah pas foto ke server.');
});
