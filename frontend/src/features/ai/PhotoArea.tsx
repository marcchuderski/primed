import { Camera, RotateCcw } from 'lucide-react';
import { useEffect, useRef, type RefObject } from 'react';
import type { AiMode } from '../../api/ai.ts';
import { Button } from '../../components/Button/Button.tsx';
import type { PreparedPhoto } from './photo.ts';
import styles from './AiPhotoSheet.module.css';

/** The photo, or camera and library buttons while there is none; the preview is drawn on a canvas (CSP, D-197). */
export function PhotoArea({
  photo,
  mode,
  disabled,
  onPick,
  onRetake,
}: {
  photo: PreparedPhoto | null;
  mode: AiMode;
  disabled: boolean;
  onPick: (file: File | undefined) => void;
  onRetake: () => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = preview.current;
    if (photo === null || target === null) {
      return;
    }
    target.width = photo.canvas.width;
    target.height = photo.canvas.height;
    target.getContext('2d')?.drawImage(photo.canvas, 0, 0);
  }, [photo]);

  const fileInput = (ref: RefObject<HTMLInputElement | null>, capture: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(capture ? { capture: 'environment' as const } : {})}
      hidden
      onChange={(e) => {
        onPick(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  if (photo !== null) {
    return (
      <div className={styles['photo']}>
        <canvas ref={preview} className={styles['preview']} aria-label="Dein Foto" role="img" />
        {!disabled && (
          <button type="button" className={styles['retake']} onClick={onRetake}>
            <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" /> Neu
          </button>
        )}
      </div>
    );
  }
  return (
    <div className={styles['photo']}>
      {fileInput(camera, true)}
      {fileInput(library, false)}
      <Camera size={30} strokeWidth={1.8} aria-hidden="true" />
      <span>
        {mode === 'label' ? 'Nährwerttabelle fotografieren' : 'Teller, Snack oder Gebäck fotografieren'}
      </span>
      <div className={styles['photoButtons']}>
        <Button onClick={() => camera.current?.click()}>Kamera</Button>
        <Button variant="tonal" onClick={() => library.current?.click()}>
          Aus Fotos
        </Button>
      </div>
    </div>
  );
}
