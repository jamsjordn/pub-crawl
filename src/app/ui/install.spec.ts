import { installRoute } from './install';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

describe('installRoute', () => {
  it('knows phones and tablets from desktops', () => {
    expect(installRoute(IPHONE, 5)).toBe('ios');
    expect(installRoute(ANDROID, 5)).toBe('android');
    expect(installRoute(MAC, 5)).toBe('ios');
    expect(installRoute(MAC, 0)).toBe('none');
  });

  it('spots browsers inside other apps', () => {
    expect(installRoute(`${IPHONE} [FBAN/FBIOS;FBAV/500.0]`, 5)).toBe('in-app');
    expect(installRoute(ANDROID.replace('; K)', '; Pixel 8; wv)'), 5)).toBe('in-app');
  });
});
