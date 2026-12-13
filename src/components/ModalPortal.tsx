import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let activeModalLocks = 0;
let savedScrollY = 0;

function lockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (activeModalLocks === 0) {
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
  }
  activeModalLocks += 1;
}

function unlockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activeModalLocks = Math.max(0, activeModalLocks - 1);
  if (activeModalLocks === 0) {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    window.scrollTo(0, savedScrollY);
  }
}

interface ModalPortalProps {
  children: React.ReactNode;
}

/**
 * 全モーダル・ボトムシートを document.body 直下へ Portal 描画し、
 * 表示中は iOS Safari の背面スクロール貫通を完全にロックする
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({ children }) => {
  useEffect(() => {
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, []);

  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
