import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DeleteKeyDialog } from '../../src/components/DeleteKeyDialog';
import { I18nProvider } from '../../src/i18n';

const target = {
  id: 'k1',
  label: 'Studio Main Key',
  fingerprintShort: '9F3A 71C2',
  hasBackupDownloaded: false,
  lastBackupAt: null,
  hasBackupVerified: false,
};

function renderDialog(overrides: Partial<typeof target> = {}, onConfirm = vi.fn()) {
  render(
    <I18nProvider>
      <DeleteKeyDialog
        open
        target={{ ...target, ...overrides }}
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    </I18nProvider>,
  );
  return onConfirm;
}

describe('DeleteKeyDialog', () => {
  it('keeps the destructive action disabled until acknowledged', () => {
    const onConfirm = renderDialog();
    const confirm = screen.getByTestId('delete-key-confirm-btn');
    expect(confirm).toBeDisabled();

    fireEvent.click(screen.getByTestId('delete-key-ack-checkbox'));
    expect(confirm).toBeEnabled();

    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('k1');
  });

  it('warns that no backup exists and deletion is unrecoverable', () => {
    renderDialog();
    expect(
      screen.getByText(/No backup export is recorded/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/cannot be recovered/i).length).toBeGreaterThan(0);
  });

  it('shows the export record when a backup exists', () => {
    renderDialog({ hasBackupDownloaded: true, lastBackupAt: '2026-12-01T00:00:00.000Z' });
    expect(screen.getByText(/backup export is recorded/i)).toBeInTheDocument();
    expect(screen.queryByText(/No backup export is recorded/i)).toBeNull();
  });

  it('shows the key label and fingerprint so the right key is confirmed', () => {
    renderDialog();
    expect(screen.getByText(/Studio Main Key/)).toBeInTheDocument();
    expect(screen.getByText(/9F3A 71C2/)).toBeInTheDocument();
  });
});
