import { shouldUseFullscreen } from '../useKiosk';

function device(userAgent: string, maxTouchPoints: number, installed = false) {
  Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
  window.matchMedia = ((query: string) => ({ matches: installed && query.includes('display-mode') })) as never;
}

describe('shouldUseFullscreen', () => {
  it('uses fullscreen in Chrome on an Android tablet', () => {
    device('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 10);
    expect(shouldUseFullscreen()).toBe(true);
  });

  it('skips it on an iPad, which reports itself as a Mac with a touch screen', () => {
    device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 5);
    expect(shouldUseFullscreen()).toBe(false);
  });

  it('skips it on an iPhone', () => {
    device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', 5);
    expect(shouldUseFullscreen()).toBe(false);
  });

  it('still uses it on a Mac without a touch screen', () => {
    device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 0);
    expect(shouldUseFullscreen()).toBe(true);
  });

  it('skips it when the app is installed to the home screen (already fullscreen)', () => {
    device('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 10, true);
    expect(shouldUseFullscreen()).toBe(false);
  });
});
