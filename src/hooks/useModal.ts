// Hook untuk memudahkan penggunaan komponen <Modal /> di seluruh halaman.
// Memberi 4 helper: showSuccess, showError, showWarning, showConfirm.
// Return objek `modal` yang langsung bisa di-spread ke prop <Modal />.

"use client";

import { useState } from "react";
import type { ModalType, ConfirmButtonVariant } from "@/components/Modal";

interface ModalState {
  isOpen: boolean;
  type: ModalType;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  confirmButtonVariant?: ConfirmButtonVariant;
}

interface ConfirmOptions {
  confirmText?: string;
  cancelText?: string;
  confirmButtonVariant?: ConfirmButtonVariant;
}

const INITIAL_STATE: ModalState = {
  isOpen: false,
  type: "info",
  title: "",
  message: "",
};

export function useModal() {
  const [modal, setModal] = useState<ModalState>(INITIAL_STATE);

  const showSuccess = (title: string, message: string) =>
    setModal({ isOpen: true, type: "success", title, message });

  const showError = (title: string, message: string) =>
    setModal({ isOpen: true, type: "error", title, message });

  const showWarning = (title: string, message: string) =>
    setModal({ isOpen: true, type: "warning", title, message });

  const showInfo = (title: string, message: string) =>
    setModal({ isOpen: true, type: "info", title, message });

  const showConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    options?: ConfirmOptions,
  ) =>
    setModal({
      isOpen: true,
      type: "confirm",
      title,
      message,
      onConfirm,
      confirmText: options?.confirmText ?? "Ya, Lanjutkan",
      cancelText: options?.cancelText ?? "Batal",
      confirmButtonVariant: options?.confirmButtonVariant ?? "primary",
    });

  const closeModal = () =>
    setModal((prev) => ({ ...prev, isOpen: false }));

  return {
    modal,
    closeModal,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showConfirm,
  };
}
