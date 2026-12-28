import { useEffect, useRef, useState } from "react";

/** Lecture de QR par la caméra : BarcodeDetector si disponible (Android), sinon jsQR (iPhone), chargé à la demande. */
export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null, stop = false, timer = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        const v = video.current!; v.srcObject = stream; await v.play();
        const Detector = (window as any).BarcodeDetector;
        const detector = Detector ? new Detector({ formats: ["qr_code"] }) : null;
        const jsQR = detector ? null : (await import("jsqr")).default;
        const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const tick = async () => {
          if (stop) return;
          if (v.readyState >= 2) {
            let code: string | undefined;
            if (detector) code = (await detector.detect(v))[0]?.rawValue;
            else { canvas.width = v.videoWidth; canvas.height = v.videoHeight; ctx.drawImage(v, 0, 0); code = jsQR!(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data; }
            if (code) { stop = true; onCode(code); return; }
          }
          timer = window.setTimeout(tick, 200);
        };
        tick();
      } catch { setError("Caméra indisponible : autorisez l'accès à la caméra (connexion HTTPS requise)."); }
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return error ? <p className="error" role="alert">{error}</p> : <div className="scanner"><video ref={video} playsInline muted /><span className="frame" aria-hidden="true" /></div>;
}
