import {httpClient} from '../../../core/api/http-client';
import {KTP_OCR_REQUEST_TIMEOUT_MS, onboardingApi} from '../api/onboarding.api';

jest.mock('react-native', () => ({Platform: {OS: 'web'}}));

jest.mock('../../../core/api/http-client', () => ({
  httpClient: {get: jest.fn(), post: jest.fn()},
}));

it.each(['checkEmail', 'checkPhone'] as const)('preserves account history for %s', async method => {
  jest.mocked(httpClient.get).mockResolvedValueOnce({data: {data: {available: true, has_blacklist: true, status: 'reused_deleted', message: 'Riwayat akun'}}});
  await expect(onboardingApi[method](method === 'checkEmail' ? 'test@example.com' : '081234567890')).resolves.toMatchObject({
    available: true, hasBlacklist: true, status: 'reused_deleted', message: 'Riwayat akun',
  });
});

describe('onboardingApi OCR KTP', () => {
  const post = jest.mocked(httpClient.post);

  const successfulOcrResponse = {
    data: {
      success: true,
      data: {
        ktp_path: 'ktp/example.jpg',
        ktp_url: 'https://app.hireloop.site/storage/ktp/example.jpg',
        extracted: {nik: '3275010101900001'},
      },
    },
  };

  it('normalizes OCR separators and ignores remote paths in preview', async () => {
    post.mockResolvedValueOnce({data: {data: {ktp_path: 'ignore', extracted: {nik: '1234 5678-9012 3456'}}}});
    const result = await onboardingApi.uploadKtp({uri: 'blob:test', file: new Blob(['photo']), name: 'test.jpg', mimeType: 'image/jpeg'});
    expect(result).toEqual({path: '', url: '', extracted: {nik: '1234567890123456'}});
  });

  it('defaults to preview and rejects unreadable NIK', async () => {
    const input = {uri: 'blob:test', file: new Blob(['photo'], {type: 'image/jpeg'}), name: 'photo.jpg', mimeType: 'image/jpeg'};
    post.mockResolvedValueOnce({data: {success: true, data: {extracted: {nik: '123'}}}});
    await expect(onboardingApi.uploadKtp(input)).rejects.toThrow('NIK tidak terbaca');
    expect(formDataValue(post.mock.calls[0][1] as FormData, 'preview_only')).toBe('1');
    expect(formDataValue(post.mock.calls[0][1] as FormData, 'defer_nik_save')).toBeUndefined();
  });

  it('previews OCR without persisting a KTP', async () => {
    await onboardingApi.uploadKtp({uri: 'blob:photo', file: new Blob(['photo'], {type: 'image/jpeg'}), name: 'photo.jpg', mimeType: 'image/jpeg'}, 'preview');
    expect(formDataValue(post.mock.calls[0][1] as FormData, 'preview_only')).toBe('1');
    expect(post).toHaveBeenCalledTimes(1);
  });

  function formDataValue(body: FormData, field: string): unknown {
    const readable = body as FormData & {
      get?: (name: string) => unknown;
      _parts?: [string, unknown][];
    };
    return readable.get?.(field) ?? readable._parts?.find(([name]) => name === field)?.[1];
  }

  beforeEach(() => {
    jest.clearAllMocks();
    post.mockResolvedValue(successfulOcrResponse);
  });

  it('uploads the browser File/Blob as image with a dedicated OCR timeout', async () => {
    const file = new Blob(['ktp-image'], {type: 'image/jpeg'});
    const result = await onboardingApi.uploadKtp({
      uri: 'blob:ktp-image',
      name: 'ktp.jpg',
      mimeType: 'image/jpeg',
      file,
    }, 'submit');

    expect(result.extracted.nik).toBe('3275010101900001');
    expect(post).toHaveBeenCalledWith(
      '/ocr/ktp',
      expect.any(FormData),
      {timeout: KTP_OCR_REQUEST_TIMEOUT_MS},
    );
    const body = post.mock.calls[0][1] as FormData;
    expect(formDataValue(body, 'image')).toBeTruthy();
    expect(formDataValue(body, 'previous_ktp_path')).toBeUndefined();
    expect(formDataValue(body, 'defer_nik_save')).toBe('1');
    expect(formDataValue(body, 'preview_only')).toBeUndefined();
  });

  it('converts a web asset URI to Blob when ImagePicker does not provide file', async () => {
    const blob = new Blob(['ktp-image'], {type: 'image/jpeg'});
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => blob,
    });
    Object.defineProperty(global, 'fetch', {
      configurable: true,
      value: fetchMock,
      writable: true,
    });

    await onboardingApi.uploadKtp({
      uri: 'blob:ktp-fallback',
      name: 'ktp.jpg',
      mimeType: 'image/jpeg',
    });

    expect(fetchMock).toHaveBeenCalledWith('blob:ktp-fallback');
    const body = post.mock.calls[0][1] as FormData;
    expect(formDataValue(body, 'image')).toBeTruthy();
  });

  it('does not call the OCR endpoint when the browser returns an empty file', async () => {
    await expect(onboardingApi.uploadKtp({
      uri: 'blob:empty-ktp',
      name: 'ktp.jpg',
      mimeType: 'image/jpeg',
      file: new Blob([], {type: 'image/jpeg'}),
    })).rejects.toThrow('File foto kosong');

    expect(post).not.toHaveBeenCalled();
  });
});

it('checks the normalized phone number against current accounts', async () => {
  jest.mocked(httpClient.get).mockResolvedValueOnce({data: {available: false, message: 'Nomor sudah terdaftar'}});
  await expect(onboardingApi.checkPhone('0812-3456-7890')).resolves.toMatchObject({available: false, message: 'Nomor sudah terdaftar'});
  expect(httpClient.get).toHaveBeenCalledWith('/prod-candidate/onboarding/check-phone', {params: {phone: '6281234567890'}});
});
