import { BrowserRouter, Routes, Route } from "react-router-dom";
import AppShell from "./components/AppShell";
import Recommend from "./pages/Recommend";
import Plan from "./pages/Plan";
import Settings from "./pages/Settings";
import { ToasterProvider } from "./ui/Toast";

export default function App() {
  return (
    <BrowserRouter>
      <ToasterProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Recommend />} />
            <Route path="/plan" element={<Plan />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </ToasterProvider>
    </BrowserRouter>
  );
}
