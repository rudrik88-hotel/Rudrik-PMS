import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

// ============================================================
// MODAL
// ============================================================

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
  hideCloseButton?: boolean;
}

const modalSizes = {
  sm:   "max-w-sm",
  md:   "max-w-lg",
  lg:   "max-w-2xl",
  xl:   "max-w-4xl",
  full: "max-w-[95vw]",
};

const Modal = ({ open, onClose, title, description, icon, children, size = "md", className, hideCloseButton }: ModalProps) => {
  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape" && open) onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  React.useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? "modal-title" : undefined}
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-[#14060A]/60 backdrop-blur-[3px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Panel */}
      <div
        className={cn(
          "relative w-full bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] shadow-2xl animate-scale-in overflow-hidden",
          "flex flex-col max-h-[92vh]",
          "rounded-2xl",
          modalSizes[size],
          className
        )}
      >
        {(title || !hideCloseButton) && (
          <div
            className="flex items-start justify-between px-6 py-4.5 border-b border-[#E6CA8B]/20 shrink-0 text-white"
            style={{
              background: "linear-gradient(135deg, #18080C 0%, #280D14 55%, #421420 100%)",
            }}
          >
            <div className="flex items-start gap-3 min-w-0">
              {icon && (
                <div className="h-9 w-9 rounded-xl bg-[#E6CA8B]/15 border border-[#E6CA8B]/30 text-[#E6CA8B] flex items-center justify-center shrink-0 mt-0.5">
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h2 id="modal-title" className="text-[16px] sm:text-[17px] font-extrabold text-white tracking-tight leading-snug">
                    {title}
                  </h2>
                )}
                {description && (
                  <p className="text-[12.5px] text-[#F3E7CC]/80 mt-0.5 leading-relaxed">{description}</p>
                )}
              </div>
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="ml-4 shrink-0 rounded-xl p-1.5 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white border border-white/10 transition-colors cursor-pointer"
              >
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        )}
        <div className="overflow-y-auto flex-1 px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

// ============================================================
// DRAWER (Side panel)
// ============================================================

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  side?: "left" | "right";
  size?: "sm" | "md" | "lg";
  footer?: React.ReactNode;
}

const drawerWidths = {
  sm: "w-80",
  md: "w-96",
  lg: "w-[480px]",
};

const Drawer = ({ open, onClose, title, description, children, side = "right", size = "md", footer }: DrawerProps) => {
  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape" && open) onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  React.useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "relative bg-white shadow-[var(--shadow-xl)] flex flex-col h-full max-h-screen animate-slide-in-right",
          drawerWidths[size],
          side === "right" ? "ml-auto" : "mr-auto"
        )}
      >
        {title && (
          <div className="flex items-start justify-between px-6 py-4 border-b border-[var(--border)] shrink-0">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--foreground)] tracking-tight">{title}</h2>
              {description && (
                <p className="text-[12.5px] text-[var(--foreground-muted)] mt-0.5 leading-relaxed">{description}</p>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close drawer"
              className="ml-4 shrink-0 rounded-[var(--radius-sm)] p-1.5 text-[var(--foreground-muted)] hover:bg-[var(--secondary)] transition-colors"
            >
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="shrink-0 px-6 py-4 border-t border-[var(--border)]">{footer}</div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// CONFIRMATION DIALOG
// ============================================================

interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  loading?: boolean;
}

const ConfirmationDialog = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading,
}: ConfirmationDialogProps) => (
  <Modal open={open} onClose={onClose} title={title} description={description} size="sm">
    <div className="flex gap-2.5 justify-end pt-2">
      <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
        {cancelLabel}
      </Button>
      <Button
        variant={variant === "danger" ? "destructive" : "primary"}
        size="sm"
        onClick={onConfirm}
        loading={loading}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

const ConfirmModal = ConfirmationDialog;

export { Modal, Drawer, ConfirmationDialog, ConfirmModal };
