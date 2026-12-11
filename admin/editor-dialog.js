const style = document.createElement("link");
style.rel = "stylesheet";
style.href = "/admin/editor-dialog.css?v=1";
document.head.append(style);

export function editorDialog(dialog, busy = () => false) {
  const handle = {
    isOpen: () => dialog.open,
    open() {
      if (dialog.open) return;
      dialog.showModal();
      dialog.querySelector('[name="nome"]')?.focus();
    },
    close() {
      if (dialog.open) dialog.close();
    },
    dismiss() {
      if (busy()) return;
      handle.close();
      handle.onDismiss?.();
    }
  };
  dialog.querySelector("[data-editor-close]").onclick = handle.dismiss;
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    handle.dismiss();
  });
  return handle;
}

export function catalogUrlInput(value, label) {
  const text = String(value ?? "").trim();
  if (/^(https?:\/\/|\/(?!\/)|\.\.?\/)/i.test(text) && !/[\\\r\n\t]/.test(text)) {
    try {
      const url = new URL(text, location.href);
      if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return text;
    } catch {}
  }
  throw new Error("Informe um endereço válido para " + label + " (https://… ou caminho do site).");
}
