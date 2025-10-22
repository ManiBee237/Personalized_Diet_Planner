export function Card({className="", ...props}){ return <div className={`card ${className}`} {...props}/>; }
export function CardHeader({title, subtitle, right}){
  return (
    <div className="flex items-start justify-between gap-2 p-4 border-b border-[var(--border)]">
      <div>
        <div className="font-semibold">{title}</div>
        {subtitle && <div className="text-xs text-gray-500 mt-0.5">{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}
export function CardBody({className="", ...props}){ return <div className={`p-4 ${className}`} {...props}/>; }
