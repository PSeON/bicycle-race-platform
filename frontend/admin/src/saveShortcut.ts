import { useEffect, useRef } from 'react';

/** Ctrl+S, or Cmd+S on a Mac, saves the open form from anywhere in it. */
export function useSaveShortcut(onSave: () => void, isEnabled: boolean): void {
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  });
  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    function handleKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, [isEnabled]);
}
