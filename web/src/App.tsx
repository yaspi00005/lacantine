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
import Agents from "./pages/tickets/Agents";
import Dotations from "./pages/tickets/Dotations";
import Partenaires from "./pages/tickets/Partenaires";
import Releves, { ReleveDetail } from "./pages/tickets/Releves";
import Valider from "./pages/tickets/Valider";
import MesRepas from "./pages/tickets/MesRepas";
import Commandes from "./pages/tickets/Commandes";
import AgentApp from "./pages/tickets/AgentApp";

export default function App() {
  const { me, app, loading } = useAuth();
  const tickets = app?.mode === "TICKETS";
  return (
    <Routes>
      {!tickets && <Route path="/menu" element={<MenuPublic />} />}
      {tickets && <Route path="/agent" element={<AgentApp />} />}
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
          me.user.role === "PARTENAIRE" ? (
          <Route element={<Layout />}>
            <Route path="/" element={<Valider />} />
            <Route path="/repas" element={<MesRepas />} />
            <Route path="/commandes" element={<Commandes />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
          ) : (
          <Route element={<Layout />}>
            <Route path="/" element={<TicketsHome />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="/dotations" element={<Dotations />} />
            <Route path="/partenaires" element={<Partenaires />} />
            <Route path="/releves" element={<Releves />} />
            <Route path="/releves/:id" element={<ReleveDetail />} />
            <Route path="/parametres" element={<Parametres />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
          )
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
