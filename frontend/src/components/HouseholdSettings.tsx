import { useState } from 'react';
import { KeyRound, Trash2, UserPlus, Users } from 'lucide-react';
import { useAddHouseholdMember, useHousehold, useRemoveHouseholdMember } from '../hooks/useHousehold';
import { apiErrorMessage } from '../lib/api';
import { authDisabled, supabase } from '../lib/supabase';

/** Kotitalous: jäsenet käyttävät samaa kauppalistaa, varastoa, reseptejä ja ateriasuunnitelmaa. */
export function HouseholdSettings() {
  const { data, isLoading, error } = useHousehold();
  const add = useAddHouseholdMember();
  const remove = useRemoveHouseholdMember();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const isOwner = data?.me.isOwner ?? false;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setAdded(null);
    if (password.length < 8) {
      setFormError('Salasanan pitää olla vähintään 8 merkkiä.');
      return;
    }
    add.mutate(
      { email, password },
      {
        onSuccess: (m) => {
          setAdded(`${m.email} lisättiin. Kerro hänelle sähköposti ja salasana, niin hän voi kirjautua.`);
          setEmail('');
          setPassword('');
        },
        onError: (err) => setFormError(apiErrorMessage(err, 'Jäsenen lisääminen epäonnistui.')),
      },
    );
  }

  return (
    <section className="card p-6 sm:p-8 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-forest-50 text-forest-600 grid place-items-center shrink-0">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display text-xl text-forest-700 leading-tight">Kotitalous</h2>
          <p className="text-ink-500 text-sm mt-1 max-w-lg">
            Kaikki jäsenet näkevät ja muokkaavat samaa kauppalistaa, varastoa, reseptejä ja
            ateriasuunnitelmaa omilla tunnuksillaan.
          </p>
        </div>
      </div>

      {isLoading && <p className="text-sm text-ink-500">Ladataan…</p>}
      {error && <p className="text-sm text-terracotta-600">Jäseniä ei saatu haettua.</p>}

      {data && (
        <ul className="divide-y divide-cream-200 rounded-2xl ring-1 ring-cream-200 overflow-hidden">
          {data.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2.5 bg-white">
              <span className="flex-1 min-w-0 text-sm text-ink-700 truncate">
                {m.email ?? 'tuntematon'}
                {m.id === data.me.id && <span className="text-ink-500"> (sinä)</span>}
              </span>
              <span className="chip bg-cream-100 text-ink-700 ring-1 ring-cream-200 shrink-0">
                {m.role === 'omistaja' ? 'omistaja' : 'jäsen'}
              </span>
              {isOwner && m.role === 'jasen' && (
                <button
                  onClick={() => {
                    if (confirm(`Poistetaanko ${m.email} kotitaloudesta? Hänen tunnuksensa poistetaan.`)) {
                      remove.mutate(m.id);
                    }
                  }}
                  aria-label={`Poista ${m.email}`}
                  className="btn-ghost !px-2 text-terracotta-500 hover:bg-terracotta-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <form onSubmit={submit} className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500">Lisää jäsen</h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sähköposti"
              autoComplete="off"
              className="input flex-1"
            />
            <input
              type="text"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="alkusalasana (väh. 8 merkkiä)"
              autoComplete="new-password"
              className="input flex-1"
            />
            <button type="submit" disabled={add.isPending} className="btn-primary shrink-0">
              <UserPlus className="w-4 h-4" /> Lisää
            </button>
          </div>
          {formError && <p className="text-sm text-terracotta-600">{formError}</p>}
          {added && <p className="text-sm text-forest-600">{added}</p>}
        </form>
      )}

      {!authDisabled() && <ChangePassword />}
    </section>
  );
}

function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) {
      setMsg({ ok: false, text: 'Salasanan pitää olla vähintään 8 merkkiä.' });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ ok: false, text: 'Salasanan vaihto epäonnistui: ' + error.message });
    else {
      setMsg({ ok: true, text: 'Salasana vaihdettu.' });
      setPw('');
      setOpen(false);
    }
  }

  return (
    <div className="pt-2 border-t border-cream-200">
      {!open ? (
        <button onClick={() => { setOpen(true); setMsg(null); }} className="btn-ghost">
          <KeyRound className="w-4 h-4" /> Vaihda oma salasana
        </button>
      ) : (
        <form onSubmit={save} className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="uusi salasana"
            autoComplete="new-password"
            className="input flex-1"
          />
          <button type="submit" disabled={busy} className="btn-primary shrink-0">Tallenna</button>
          <button type="button" onClick={() => setOpen(false)} className="btn-ghost shrink-0">Peruuta</button>
        </form>
      )}
      {msg && <p className={msg.ok ? 'text-sm text-forest-600 mt-2' : 'text-sm text-terracotta-600 mt-2'}>{msg.text}</p>}
    </div>
  );
}
