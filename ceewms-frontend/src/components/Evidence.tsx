import { useEffect, useState } from "react";
import { api, apiBlob } from "../api/client";

export default function Evidence({ listPath, filePath }: { listPath: string; filePath: string }) {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    let dead = false;
    const urls: string[] = [];
    (async () => {
      try {
        const list = await api(listPath);
        const out: any[] = [];
        for (const e of list) { const u = await apiBlob(filePath + "/" + e.id); urls.push(u); out.push({ u, mime: e.mime || "" }); }
        if (!dead) setItems(out);
      } catch (e) { /* not allowed or nothing to show */ }
    })();
    return () => { dead = true; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [listPath]);
  if (!items.length) return null;
  return (
    <div className="noprint">
      <h2>Evidence</h2>
      <div className="evi">
        {items.map((x, i) => x.mime.startsWith("video")
          ? <video key={i} src={x.u} controls />
          : <a key={i} href={x.u} target="_blank" rel="noreferrer"><img src={x.u} alt="Evidence" /></a>)}
      </div>
    </div>
  );
}