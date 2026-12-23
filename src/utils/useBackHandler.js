import { useEffect, useRef } from 'react';
import { backStack } from './backStack';

// While `isOpen` is true, the Android back button calls `onClose` (the last
// opened component first). The latest `onClose` is read through a ref, so a
// parent re-render with a new inline function neither re-registers nor moves
// the entry to the top of the stack. Without the native app nothing happens.
export const useBackHandler = (isOpen, onClose) => {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    return backStack.push(() => onCloseRef.current?.());
  }, [isOpen]);
};
