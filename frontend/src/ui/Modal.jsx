export default function Modal({open, title, children, actions, onClose}){
  if(!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}/>
      <div className="relative z-10 w-full max-w-lg card overflow-hidden">
        <div className="p-4 border-b border-[var(--border)] font-semibold">{title}</div>
        <div className="p-4">{children}</div>
        {actions && <div className="p-3 border-t border-[var(--border)] flex justify-end gap-2">{actions}</div>}
      </div>
    </div>
  );
}
