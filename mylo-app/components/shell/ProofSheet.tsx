'use client';

import { useEffect, useRef, useState } from 'react';
import '@/styles/proof.css';
import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import { saveProof, settleProof, useProofAsk } from '@/lib/goals/proof';

/* The camera before a tick: snap what you did, see it, then it counts. */
export default function ProofSheet() {
  const ask = useProofAsk();
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (ask) return;
    const t = setTimeout(() => { setFile(null); setPreview(null); setBusy(false); setErr(''); }, 300);
    return () => clearTimeout(t);
  }, [ask]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setFile(f); setErr('');
    setPreview(URL.createObjectURL(f));
  };
  const use = async () => {
    if (!ask || !file || busy) return;
    setBusy(true); setErr('');
    const r = await saveProof(ask, file);
    setBusy(false);
    if (r === 'ok') settleProof(true);
    else setErr(r === 'signed-out' ? 'Sign in to save your proof.' : 'The photo didn’t save. Check your connection and try again.');
  };

  return (
    <Sheet open={!!ask} onClose={() => { if (!busy) settleProof(false); }} title="Show it’s done" sub={ask?.title} labelId="proof-sheet">
      <div className="pr-sheet">
        {preview
          ? <div className="pr-shot"><img src={preview} alt="Your proof" /></div>
          : (
            <button type="button" className="pr-snap" onClick={() => cam.current?.click()}>
              <span className="pr-snap-icon"><Icon name="profile/camera" size={30} /></span>
              <span className="t-body ax-600">Take a photo</span>
              <span className="t-caption c-2">It shows on your profile with this task</span>
            </button>
          )}
        {err && <p className="pr-err" role="alert">{err}</p>}
        {preview ? <>
          <button type="button" className="btn-primary" disabled={busy} onClick={use}>{busy ? 'Saving…' : 'Use this photo'}</button>
          <button type="button" className="pr-link" disabled={busy} onClick={() => cam.current?.click()}>Take another</button>
        </> : (
          <button type="button" className="pr-link" onClick={() => lib.current?.click()}>Pick from photos</button>
        )}
      </div>
      <input ref={cam} type="file" accept="image/*,.heic,.heif" capture="environment" hidden onChange={pick} />
      <input ref={lib} type="file" accept="image/*,.heic,.heif" hidden onChange={pick} />
    </Sheet>
  );
}
