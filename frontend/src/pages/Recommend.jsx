import { useMemo, useState } from "react";
import Button from "../ui/Button";
import { Card, CardHeader, CardBody } from "../ui/Card";
import { Field } from "../ui/Field";
import Input from "../ui/Input";
import Skeleton from "../ui/Skeleton";
import { store } from "../lib/storage";
import { suitabilityScore } from "../lib/scorer";

export default function Recommend(){
  const user = store.get("user");
  const recipes = store.get("recipes", []);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const list = useMemo(()=>{
    const q = query.trim().toLowerCase();
    const base = q ? recipes.filter(r => r.title?.toLowerCase().includes(q)) : recipes;
    return base
      .map(r => ({...r, score: suitabilityScore(user, r.macros)}))
      .sort((a,b)=>b.score - a.score);
  },[recipes, user, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-semibold">Recommendations</h1>
          <p className="text-sm text-gray-500">Ranked by match with your targets.</p>
        </div>
        <Button variant="brand" onClick={()=>setLoading(true)}>Refresh</Button>
      </div>

      <Card>
        <CardBody>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Search">
              <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search recipes..."/>
            </Field>
          </div>
        </CardBody>
      </Card>

      {loading ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({length:6}).map((_,i)=>(
            <Card key={i}><CardBody><Skeleton className="h-5 w-1/2 mb-3"/><Skeleton className="h-24 w-full"/></CardBody></Card>
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map(r=>(
            <Card key={r.id} className="overflow-hidden">
              <CardHeader title={r.title} subtitle={`${Math.round((r.score??0)*100)}% match`} />
              <CardBody>
                <div className="flex flex-wrap gap-2">
                  <span className="chip">kCal {Math.round(r?.macros?.cal||0)}</span>
                  <span className="chip">P {Math.round(r?.macros?.protein||0)}</span>
                  <span className="chip">C {Math.round(r?.macros?.carbs||0)}</span>
                  <span className="chip">F {Math.round(r?.macros?.fat||0)}</span>
                </div>
              </CardBody>
            </Card>
          ))}
          {!list.length && (
            <Card className="col-span-full"><CardBody className="text-center text-sm text-gray-500">No recipes found.</CardBody></Card>
          )}
        </div>
      )}
    </div>
  );
}
