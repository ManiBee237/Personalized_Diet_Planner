import { useEffect, useState } from "react";
import { store } from "../lib/storage";

export default function Profile() {
  const [form, setForm] = useState(() => store.get("user", {
    name: "You",
    age: 30, sex: "M",
    height_cm: 170, weight_kg: 70,
    activity_level: "light", // sedentary|light|moderate|active
    diet: "veg",             // veg|vegan|non-veg
    allergies: [],
    conditions: [],          // e.g. ["type2_diabetes","hypercholesterolemia"]
    targets: { calories: 2000, protein_g: 90, carbs_g: 220, fat_g: 60 }
  }));

  useEffect(() => { store.set("user", form); }, [form]);

  const bmi = form.weight_kg && form.height_cm
    ? (form.weight_kg / ((form.height_cm/100)**2)).toFixed(1) : "-";

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Your Profile</h2>

        <Text label="Name" val={form.name} onChange={v=>setForm({...form,name:v})}/>
        <Row>
          <Text label="Age" type="number" val={form.age} onChange={v=>setForm({...form,age:+v})}/>
          <Select label="Sex" val={form.sex} onChange={v=>setForm({...form,sex:v})}
            options={["M","F"]} />
        </Row>
        <Row>
          <Text label="Height (cm)" type="number" val={form.height_cm} onChange={v=>setForm({...form,height_cm:+v})}/>
          <Text label="Weight (kg)" type="number" val={form.weight_kg} onChange={v=>setForm({...form,weight_kg:+v})}/>
        </Row>

        <Select label="Activity" val={form.activity_level}
          onChange={v=>setForm({...form,activity_level:v})}
          options={["sedentary","light","moderate","active"]} />

        <Select label="Diet" val={form.diet}
          onChange={v=>setForm({...form,diet:v})}
          options={["veg","vegan","non-veg"]} />

        <TagInput label="Allergies" values={form.allergies}
          onChange={vals=>setForm({...form,allergies:vals})} />

        <TagInput label="Conditions" values={form.conditions}
          placeholder="type2_diabetes, hypercholesterolemia"
          onChange={vals=>setForm({...form,conditions:vals})} />
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Targets</h2>
        <Row>
          <Text label="Calories / day" type="number" val={form.targets.calories}
            onChange={v=>setForm({...form,targets:{...form.targets,calories:+v}})}/>
          <Text label="Protein (g)" type="number" val={form.targets.protein_g}
            onChange={v=>setForm({...form,targets:{...form.targets,protein_g:+v}})}/>
        </Row>
        <Row>
          <Text label="Carbs (g)" type="number" val={form.targets.carbs_g}
            onChange={v=>setForm({...form,targets:{...form.targets,carbs_g:+v}})}/>
          <Text label="Fat (g)" type="number" val={form.targets.fat_g}
            onChange={v=>setForm({...form,targets:{...form.targets,fat_g:+v}})}/>
        </Row>

        <div className="rounded-xl bg-gray-50 p-4">
          <div className="text-sm">BMI: <b>{bmi}</b></div>
          <p className="text-xs text-gray-500 mt-2">Your details auto-save.</p>
        </div>
      </div>
    </div>
  );
}

function Row({children}) { return <div className="grid grid-cols-2 gap-3">{children}</div>; }

function Text({label,val,onChange,type="text"}) {
  return (
    <label className="block">
      <div className="text-sm mb-1">{label}</div>
      <input className="w-full rounded-xl border px-3 py-2"
        type={type} value={val ?? ""} onChange={e=>onChange(e.target.value)} />
    </label>
  );
}

function Select({label,val,onChange,options}) {
  return (
    <label className="block">
      <div className="text-sm mb-1">{label}</div>
      <select className="w-full rounded-xl border px-3 py-2" value={val}
        onChange={e=>onChange(e.target.value)}>
        {options.map(o=> <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}

function TagInput({label, values=[], onChange, placeholder="comma,separated"}) {
  return (
    <label className="block">
      <div className="text-sm mb-1">{label}</div>
      <input className="w-full rounded-xl border px-3 py-2"
        placeholder={placeholder}
        value={values.join(",")}
        onChange={e=>onChange(e.target.value.split(",").map(s=>s.trim()).filter(Boolean))}/>
    </label>
  );
}
