import { createContext, useContext, useState, useCallback } from "react";

const ToastCtx = createContext(null);

export function ToasterProvider({children}){
  const [items, setItems] = useState([]);
  const push = useCallback((msg, type="info", ms=2200)=>{
    const id = Math.random().toString(36).slice(2);
    setItems(prev => [...prev, {id, msg, type}]);
    setTimeout(()=> setItems(prev => prev.filter(x=>x.id!==id)), ms);
  },[]);
  return (
    <ToastCtx.Provider value={{push}}>
      {children}
      <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
        {items.map(t=>(
          <div key={t.id} className="px-4 py-2 rounded-xl text-sm shadow-lg border"
               style={{background:"var(--panel)", borderColor:"var(--border)"}}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export function useToast(){ return useContext(ToastCtx); }
