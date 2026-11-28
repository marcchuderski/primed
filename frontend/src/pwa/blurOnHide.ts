/**
 * iOS shows the system dialog "Eingabe widerrufen" (shake to undo) when the phone moves while a text field
 * still has focus and typing history, e.g. when picking it up and unlocking (10.7, D-194). Leaving the app
 * blurs the focused field, so there is nothing to undo when it comes back. Typed values stay in the field.
 */
export function blurFocusedField(doc: Document = document): void {
  const active = doc.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    (active instanceof HTMLElement && active.isContentEditable)
  ) {
    active.blur();
  }
}

export function installBlurOnHide(doc: Document = document, win: Window = window): () => void {
  const onVisibility = () => {
    if (doc.visibilityState === 'hidden') {
      blurFocusedField(doc);
    }
  };
  const onPageHide = () => {
    blurFocusedField(doc);
  };
  doc.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pagehide', onPageHide);
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility);
    win.removeEventListener('pagehide', onPageHide);
  };
}
