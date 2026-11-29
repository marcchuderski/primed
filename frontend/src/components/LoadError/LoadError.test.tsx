import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadError } from './LoadError.tsx';

describe('LoadError', () => {
  it('names the problem and offers a retry', async () => {
    const onRetry = vi.fn();
    render(
      <LoadError
        title="Dein Tag lässt sich gerade nicht laden."
        message="Keine Verbindung."
        onRetry={onRetry}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Dein Tag lässt sich gerade nicht laden.');
    expect(alert).toHaveTextContent('Keine Verbindung.');
    await userEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
