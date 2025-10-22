export default function Button({variant="default", className="", ...props}){
  const map = {
    default: "btn",
    ghost: "btn btn-ghost",
    brand: "btn btn-brand",
    danger: "btn btn-danger",
  };
  return <button className={`${map[variant]||map.default} ${className}`} {...props} />;
}
