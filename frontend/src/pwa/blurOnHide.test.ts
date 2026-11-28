import { installBlurOnHide } from './blurOnHide.ts';

describe('installBlurOnHide (10.7)', () => {
  const setVisibility = (state: 'hidden' | 'visible') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('blurs a focused text field when the app is left, keeping its value', () => {
    const uninstall = installBlurOnHide();
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    input.value = 'Skyr';
    expect(document.activeElement).toBe(input);

    setVisibility('visible');
    expect(document.activeElement).toBe(input);
    setVisibility('hidden');
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe('Skyr');

    input.focus();
    window.dispatchEvent(new Event('pagehide'));
    expect(document.activeElement).not.toBe(input);

    uninstall();
    input.remove();
  });

  it('leaves buttons alone', () => {
    const uninstall = installBlurOnHide();
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    setVisibility('hidden');
    expect(document.activeElement).toBe(button);
    uninstall();
    button.remove();
  });
});
