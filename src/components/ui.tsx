import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export function Button({ className = '', variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button className={`btn btn-${variant} ${className}`} {...props} />;
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`input ${className}`} {...props} />;
});
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`input ${className}`} {...props} />;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
export function Modal({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; children: ReactNode }) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/45" />
    <Dialog.Content className="modal">
      <Dialog.Title className="font-semibold text-xl text-ink">{title}</Dialog.Title>
      <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>
      <Dialog.Close className="absolute right-5 top-5 text-muted hover:text-ink" aria-label="Fechar"><X size={20} /></Dialog.Close>
      <div className="mt-6">{children}</div>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
export function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty"><div className="empty-icon">✳</div><p className="font-semibold text-ink">{title}</p><p className="mt-1 text-sm text-muted">{text}</p></div>;
}
