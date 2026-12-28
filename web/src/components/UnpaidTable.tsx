import { useState } from "react";
import { api, fcfa } from "../api";
import { useAuth } from "../auth";
import { initials } from "./Layout";

export type UnpaidRow = { kind: "sale" | "event"; id: number; number: string; client: { name: string; phone?: string; whatsapp_consent: boolean } | null; date: string; due: number; bucket: string; last_reminder: string | null };

export default function UnpaidTable({ rows, onChange, compact }: { rows: UnpaidRow[]; onChange?: () => void; compact?: boolean }) {
  const { can } = useAuth();
  const [msg, setMsg] = useState("");

  // Lien WhatsApp pré-rempli : l'application ouvre WhatsApp, l'utilisateur appuie sur Envoyer.
  const remind = async (r: UnpaidRow) => {
    setMsg("");
    const win = window.open("", "_blank"); // ouvert pendant le clic pour éviter le blocage des pop-ups
    try {
      const { whatsapp_url } = await api<{ whatsapp_url: string }>("/unpaid/remind", { body: { kind: r.kind, id: r.id } });
      if (win) win.location.href = whatsapp_url; else window.location.href = whatsapp_url;
      onChange?.();
    } catch (e) {
      win?.close();
      setMsg((e as Error).message);
    }
  };

  if (rows.length === 0) return <p className="lab">{compact ? "Aucune relance prévue aujourd'hui." : "Aucun impayé."}</p>;
  const last = (r: UnpaidRow) => (r.last_reminder ? new Date(r.last_reminder).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "jamais");
  return (
    <>
      {msg && <p className="error" role="alert">{msg}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Client</th><th>Commande</th><th>Montant dû</th><th>Ancienneté</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.kind + r.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="avatar" aria-hidden="true">{initials(r.client?.name ?? "?")}</span>
                    <span><strong>{r.client?.name ?? "—"}</strong><br /><span className="lab">Dernière relance : {last(r)}</span></span>
                  </div>
                </td>
                <td>{r.number}</td>
                <td style={{ fontFamily: "var(--titre)", fontWeight: 700 }}>{fcfa(r.due)}</td>
                <td><span className={`tag ${r.bucket === "+30 j" ? "danger" : r.bucket === "8-30 j" ? "warn" : "neutral"}`}>{r.bucket.replace("-", "–")}</span></td>
                <td style={{ textAlign: "right" }}>
                  {can("GERANT", "COMPTABLE") && (
                    <button className="btn wa" onClick={() => remind(r)} disabled={!r.client?.phone || !r.client.whatsapp_consent} title={!r.client?.whatsapp_consent ? "Pas de numéro ou pas d'accord du client" : undefined}>
                      Relancer · WhatsApp
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
