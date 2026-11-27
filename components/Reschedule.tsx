'use client';

import { useState } from 'react';
import { longDate } from '@/lib/dates';

export type RescheduleDay = { date: string; hours: string; available: boolean };

export default function Reschedule(props: { orderId: string; current: string; deadline: string; days: RescheduleDay[] }) {
  const { orderId, current, deadline, days } = props;
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const choices = days.filter((d) => d.date !== current);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/order/${orderId}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur, réessayez.');
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="reschedule">
      <p className="reschedule-note">
        <strong>Un imprévu ?</strong> Vous pouvez changer de jour de retrait jusqu’au <strong>{deadline}</strong>. La nouvelle date doit être au moins 48 h après aujourd’hui.
      </p>
      {!open ? (
        <button type="button" className="small-btn" onClick={() => setOpen(true)}>Modifier ma date de retrait</button>
      ) : (
        <form onSubmit={submit}>
          <select className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Nouvelle date de retrait">
            <option value="">Choisir un nouveau jour…</option>
            {choices.map((d) => (
              <option key={d.date} value={d.date} disabled={!d.available}>
                {longDate(d.date)} ({d.available ? d.hours : 'complet'})
              </option>
            ))}
          </select>
          <div className="reschedule-actions">
            <button className="btn" disabled={!date || loading} style={{ marginTop: 0 }}>{loading ? 'Enregistrement…' : 'Valider cette date'}</button>
            <button type="button" className="small-btn" onClick={() => { setOpen(false); setError(''); }}>Annuler</button>
          </div>
          {error && <div className="error" role="alert">{error}</div>}
        </form>
      )}
    </div>
  );
}
