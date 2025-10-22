export function Field({label, hint, children}){
  return (
    <label className="block">
      {label && <div className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">{label}</div>}
      {children}
      {hint && <div className="text-xs text-gray-500 mt-1">{hint}</div>}
    </label>
  );
}
