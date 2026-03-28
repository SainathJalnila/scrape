'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function Modal({ isOpen, onClose, title, description, children, className }: ModalProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 modal-portal-content"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div 
        className="absolute inset-0 bg-zinc-950/80 backdrop-blur-md animate-in fade-in duration-500"
        onClick={onClose}
      />
      <div className={cn(
        "relative w-[95%] max-w-2xl max-h-[90vh] premium-card bg-white dark:bg-zinc-950 p-0 shadow-2xl animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-500 overflow-hidden flex flex-col border border-zinc-200 dark:border-zinc-800 rounded-[2rem]",
        className
      )}>
        <div className="flex items-center justify-between p-8 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-foreground italic uppercase tracking-tighter leading-none">{title}</h2>
            {description && (
              <p className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">{description}</p>
            )}
          </div>
          <button 
            onClick={onClose}
            className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 text-zinc-500 hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all active:scale-95 group"
          >
            <X className="h-5 w-5 group-hover:rotate-90 transition-transform duration-300" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-8 pt-2">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
