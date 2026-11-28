import { act, fireEvent, render, screen } from '@testing-library/react';
import { RESUME_REFRESH_MS, usePullToRefresh, useRefreshOnResume } from './usePullToRefresh.ts';

function Pull({ onRefresh }: { onRefresh: () => void }) {
  const pull = usePullToRefresh(onRefresh);
  return <output aria-label="pull">{pull}</output>;
}

const touch = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }] });

function drag(dy: number, dx = 0) {
  fireEvent.touchStart(document.body, touch(100, 100));
  fireEvent.touchMove(document.body, touch(100 + dx, 100 + dy));
}

describe('usePullToRefresh (10.4)', () => {
  afterEach(() => {
    document.querySelectorAll('dialog').forEach((d) => {
      d.remove();
    });
  });

  it('refreshes after pulling far enough at the top and shows the distance meanwhile', () => {
    const onRefresh = vi.fn();
    render(<Pull onRefresh={onRefresh} />);
    drag(100); // damped to 50
    expect(screen.getByLabelText('pull')).toHaveTextContent('50');
    fireEvent.touchEnd(document.body, { touches: [] });
    expect(onRefresh).not.toHaveBeenCalled();

    drag(200); // damped to 96 (max)
    expect(screen.getByLabelText('pull')).toHaveTextContent('96');
    fireEvent.touchEnd(document.body, { touches: [] });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('pull')).toHaveTextContent('0');
  });

  it('ignores horizontal swipes and pulls while a sheet is open', () => {
    const onRefresh = vi.fn();
    render(<Pull onRefresh={onRefresh} />);
    drag(30, 120);
    fireEvent.touchEnd(document.body, { touches: [] });
    expect(onRefresh).not.toHaveBeenCalled();

    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    drag(200);
    fireEvent.touchEnd(document.body, { touches: [] });
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

describe('useRefreshOnResume (10.4)', () => {
  function Resume({ onResume, now }: { onResume: () => void; now: () => number }) {
    useRefreshOnResume(onResume, now);
    return null;
  }

  const setVisibility = (state: 'hidden' | 'visible') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  };

  it('reloads only after a longer time in the background', () => {
    let t = 0;
    const now = () => t;
    const onResume = vi.fn();
    render(<Resume onResume={onResume} now={now} />);

    setVisibility('hidden');
    t = RESUME_REFRESH_MS - 1;
    setVisibility('visible');
    expect(onResume).not.toHaveBeenCalled();

    setVisibility('hidden');
    t += RESUME_REFRESH_MS;
    setVisibility('visible');
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
