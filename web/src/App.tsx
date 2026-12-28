import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import MfaSetup from "./pages/MfaSetup";
import Dashboard from "./pages/Dashboard";
import Vente from "./pages/Vente";
import Depenses from "./pages/Depenses";
import Traiteur from "./pages/Traiteur";
import Prestation from "./pages/Prestation";
import Impayes from "./pages/Impayes";
import Menus from "./pages/Menus";
import MenuPublic from "./pages/MenuPublic";
import Admin from "./pages/Admin";
import Setup from "./pages/Setup";
import Parametres from "./pages/Parametres";
import TicketsHome from "./pages/TicketsHome";

export default function App() {
  const { me, app, loading } = useAuth();
  const tickets = app?.mode === "TICKETS";
  return (
    <Routes>
      {!tickets && <Route path="/menu" element={<MenuPublic />} />}
      {loading ? (
        <Route path="*" element={<p style={{ padding: 24 }}>Chargement…</p>} />
      ) : !app?.configured ? (
        <Route path="*" element={<Setup />} />
      ) : !me ? (
        <Route path="*" element={<Login />} />
      ) : me.mfa_setup_required ? (
        <Route path="*" element={<MfaSetup />} />
      ) : (
        tickets ? (
          <Route element={<Layout />}>
            <Route path="/" element={<TicketsHome />} />
            <Route path="/parametres" element={<Parametres />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
        ) : (
        <Route element={<Layout />}>
          <Route path="/" element={me.user.role === "CAISSIER" ? <Navigate to="/vente" /> : me.user.role === "ACHATS" ? <Navigate to="/depenses" /> : <Dashboard />} />
          <Route path="/vente" element={<Vente />} />
          <Route path="/depenses" element={<Depenses />} />
          <Route path="/traiteur" element={<Traiteur />} />
          <Route path="/traiteur/:id" element={<Prestation />} />
          <Route path="/impayes" element={<Impayes />} />
          <Route path="/menus" element={<Menus />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/parametres" element={<Parametres />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Route>
        )
      )}
    </Routes>
  );
}
