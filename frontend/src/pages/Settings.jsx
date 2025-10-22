import { useState, useEffect } from "react";
import { Card, CardHeader, CardBody } from "../ui/Card";
import { Field } from "../ui/Field";
import Button from "../ui/Button";
import { store } from "../lib/storage";

export default function Settings(){
  const [user, setUser] = useState(store.get("user") || {
    name:"", conditions:[], targets:{ calories:2000, protein_g:90, carbs_g:220, fat_g:60 }
  });

  useEffect(()=>{ store.set("user", user); }, [user]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Settings</h1>

      <Card>
        <CardHeader title="Profile" subtitle="Your preferences are stored only in this browser." />
        <CardBody className="grid md:grid-cols-2 gap-4">
          <Field label="Name">
            <input className="input" value={user.name} onChange={e=>setUser({...user, name:e.target.value})}/>
          </Field>

          <Field label="Daily Calories">
            <input type="number" className="input"
              value={user.targets.calories}
              onChange={e=>setUser({...user, targets:{...user.targets, calories:Number(e.target.value||0)}})}/>
          </Field>

          <Field label="Protein (g)">
            <input type="number" className="input"
              value={user.targets.protein_g}
              onChange={e=>setUser({...user, targets:{...user.targets, protein_g:Number(e.target.value||0)}})}/>
          </Field>

          <Field label="Carbs (g)">
            <input type="number" className="input"
              value={user.targets.carbs_g}
              onChange={e=>setUser({...user, targets:{...user.targets, carbs_g:Number(e.target.value||0)}})}/>
          </Field>

          <Field label="Fat (g)">
            <input type="number" className="input"
              value={user.targets.fat_g}
              onChange={e=>setUser({...user, targets:{...user.targets, fat_g:Number(e.target.value||0)}})}/>
          </Field>
        </CardBody>
      </Card>

      <div className="flex gap-3">
        <Button variant="brand" onClick={()=>alert('Saved!')}>Save changes</Button>
        <Button variant="ghost" onClick={()=>{
          localStorage.clear();
          window.location.reload();
        }}>Reset all</Button>
      </div>
    </div>
  );
}
