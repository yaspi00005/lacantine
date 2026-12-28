import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ApiError } from "../../api";

export const errMsg = (e: unknown) => {
  const f = e instanceof ApiError ? e.fields : undefined;
  return f ? Object.values(f)[0][0] : (e as Error).message;
};
export const monthLabel = (p: string) => new Date(p + "-01T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
export const n = (v: number) => new Intl.NumberFormat("fr-FR").format(v || 0);
export const dt = (s: string) => new Date(s).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** QR code rendu localement (aucun service externe). */
export function Qr({ value, size = 132 }: { value: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: "M" }).then(setSrc); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt="QR code personnel" /> : null;
}

/** Sélecteur de mois (AAAA-MM). */
export function MonthPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="month" value={value} max={new Date().toISOString().slice(0, 7)} onChange={(e) => e.target.value && onChange(e.target.value)} style={{ width: 190 }} aria-label="Mois" />;
}
