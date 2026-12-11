import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import type { StudyUser } from './study-firebase';
import { studyFirebaseConfig } from './study-firebase-config';
import {
  importGuestCompletions, setStudyAccountScope, subscribeStudyActivity,
  studyActivityRevision, getStudySyncStatus,
} from './study-profiles';
import './study-profiles.css';

type Client = typeof import('./study-firebase');
type Session = { user: StudyUser | null; loading: boolean; unavailable: boolean };
const configured = Boolean(studyFirebaseConfig);
const Account = createContext<null | {
  scope: string;
  user: StudyUser | null;
  loading: boolean;
  unavailable: boolean;
  retry: () => void;
  getClient: () => Promise<Client>;
}>(null);

const loadClient = () => import('./study-firebase');
const unavailable = () => Promise.reject(new Error('O login ainda não está configurado.'));
function useConnection() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const refresh = () => setOnline(navigator.onLine);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => { window.removeEventListener('online', refresh); window.removeEventListener('offline', refresh); };
  }, []);
  return online;
}

export function useStudyActivity() {
  return useSyncExternalStore(subscribeStudyActivity, studyActivityRevision, () => 0);
}

export function StudyAccountProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Session>({ user: null, loading: configured, unavailable: false });
  const [client, setClient] = useState<Client>();
  const [restart, setRestart] = useState(0);
  const online = useConnection();
  useEffect(() => {
    if (!configured) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      if (!disposed) setCurrent(value => value.loading ? { ...value, loading: false, unavailable: true } : value);
    }, 7000);
    void loadClient().then(next => {
      if (disposed) return;
      setClient(next);
      stop = next.watchStudyAuth(user => {
        window.clearTimeout(timer);
        setStudyAccountScope(user?.uid);
        setCurrent({ user, loading: false, unavailable: false });
      });
    }).catch(() => {
      if (disposed) return;
      window.clearTimeout(timer);
      setStudyAccountScope();
      setCurrent({ user: null, loading: false, unavailable: true });
    });
    return () => { disposed = true; window.clearTimeout(timer); stop?.(); };
  }, []);
  const uid = current.user?.uid;
  const verified = current.user?.emailVerified;
  useEffect(() => {
    if (!client || !uid || !verified || !online) return;
    return client.startStudyFirebaseSync(uid);
  }, [client, uid, verified, restart, online]);
  return <Account.Provider value={{
    ...current,
    scope: current.loading ? 'loading' : uid ?? 'visitor',
    retry: () => setRestart(i => i + 1),
    getClient: configured ? loadClient : unavailable,
  }}>{children}</Account.Provider>;
}

export function useStudyAccount() {
  const context = useContext(Account);
  return context ?? {
    scope: 'visitor', user: null, loading: false, unavailable: false, retry: () => {}, getClient: unavailable,
  };
}

type Mode = 'signin' | 'signup' | 'reset';
function explain(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
  if (code === 'auth/email-already-in-use') return 'Não foi possível criar a conta. Se já tiver cadastro, entre ou recupere sua senha.';
  if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') return 'Escolha uma senha mais forte.';
  if (code === 'auth/invalid-email') return 'Confira o formato do e-mail.';
  if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') return 'E-mail ou senha inválidos.';
  if (code === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde um pouco antes de tentar de novo.';
  if (code === 'auth/network-request-failed') return 'Confira sua conexão e tente novamente.';
  return 'Não foi possível concluir. Tente novamente.';
}

export default function StudyProfiles() {
  const { user, loading, unavailable, getClient, retry } = useStudyAccount();
  useStudyActivity();
  const sync = getStudySyncStatus();
  const online = useConnection();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showImport, setShowImport] = useState(false);

  function choose(next: Mode) {
    setMode(next);
    setPassword('');
    setMessage('');
  }

  async function act(fn: (sdk: Client) => Promise<void>) {
    setBusy(true); setMessage('');
    try { await fn(await getClient()); }
    catch (error) { setMessage(explain(error)); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void act(async sdk => {
      if (mode === 'reset') {
        await sdk.sendStudyPasswordReset(email.trim());
        setMessage('Se o endereço tiver uma conta, o link de recuperação chegará por e-mail.');
      } else if (mode === 'signup') {
        await sdk.createStudyAccount(email.trim(), password);
      } else {
        await sdk.enterStudyAccount(email.trim(), password);
      }
      setPassword('');
    });
  }

  const syncSummary = !online ? 'Sem conexão. Alterações ficam na fila deste navegador.'
    : sync.error ? 'A sincronização não foi confirmada.'
      : sync.awaitingServer ? 'Aguardando confirmação da nuvem.'
        : sync.pending ? 'Sincronizando seu progresso…' : 'Progresso da conta sincronizado.';
  return <div className="study-profile-widget">
    <button className="study-profile-trigger" type="button" aria-haspopup="dialog" disabled={loading}
      onClick={() => dialog.current?.showModal()}>
      <UserRound size={18} aria-hidden="true" /><span>{user ? (user.emailVerified ? 'Minha conta' : 'Confirmar e-mail') : configured ? 'Entrar' : 'Conta'}</span>
    </button>
    <dialog ref={dialog} aria-labelledby="study-profile-heading" className="study-profile-dialog"
      onClose={() => { setPassword(''); setShowImport(false); setMessage(''); }}>
      <div className="study-profile-dialog-head">
        <h2 id="study-profile-heading">Conta de estudo</h2>
        <button className="study-profile-close" type="button" aria-label="Fechar conta" onClick={() => dialog.current?.close()}>×</button>
      </div>
      {!configured || unavailable ? <p>A sincronização com Firebase ainda não está disponível nesta versão. Sem entrar, o progresso fica só neste navegador.</p>
        : user ? <>
          <p className="study-profile-email">{user.email}</p>
          {user.emailVerified ? <>
            <p role="status">{syncSummary}</p>
            {sync.error && <button className="training-secondary" type="button" onClick={retry}>Tentar sincronizar</button>}
            <p>O histórico de casos concluídos e a revisão acompanham a conta. Notas livres, exames e imagens não são enviados.</p>
            {!showImport ? <button type="button" className="training-secondary" onClick={() => setShowImport(true)}>Importar progresso sem login</button>
              : <div className="study-profile-actions">
                <p>Use só se o progresso salvo neste navegador for seu. A importação copia conclusões e itens de revisão; não substitui o histórico da conta.</p>
                <button type="button" className="training-primary" disabled={sync.awaitingServer || sync.error} onClick={() => {
                  const count = importGuestCompletions(); setShowImport(false);
                  setMessage(count ? `${count} itens adicionados à fila de sincronização.` : 'Não há itens novos para importar.');
                }}>Confirmar importação</button>
                <button type="button" className="training-secondary" onClick={() => setShowImport(false)}>Cancelar</button>
              </div>}
          </> : <>
            <p>Confirme seu endereço pelo link enviado por e-mail para ativar a sincronização.</p>
            <div className="study-profile-actions">
              <button className="training-primary" type="button" disabled={busy} onClick={() => void act(async sdk => {
                if (!await sdk.refreshStudyVerification()) setMessage('O e-mail ainda não foi confirmado.');
              })}>Já confirmei</button>
              <button className="training-secondary" type="button" disabled={busy} onClick={() => void act(async sdk => {
                await sdk.resendStudyVerification(); setMessage('E-mail de verificação reenviado.');
              })}>Reenviar e-mail</button>
            </div>
          </>}
          <button type="button" className="training-secondary" disabled={busy} onClick={() => void act(sdk => sdk.signOutStudyAccount())}>Sair da conta</button>
        </> : <>
          <p>Entre para guardar seus casos concluídos e sua revisão na sua conta. Sem entrar, o progresso fica só neste navegador.</p>
          <form className="study-profile-form" onSubmit={submit}>
            <label>E-mail<input required autoComplete="email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {mode !== 'reset' && <label>Senha<input required minLength={mode === 'signup' ? 8 : undefined}
              type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>}
            <button className="training-primary" disabled={busy} type="submit">{mode === 'signup' ? 'Criar conta' : mode === 'reset' ? 'Enviar link' : 'Entrar'}</button>
          </form>
          <div className="study-profile-actions">
            {mode !== 'signin' && <button className="training-secondary" type="button" onClick={() => choose('signin')}>Voltar para entrar</button>}
            {mode === 'signin' && <><button className="training-secondary" type="button" onClick={() => choose('signup')}>Criar conta</button>
              <button className="training-secondary" type="button" onClick={() => choose('reset')}>Esqueci a senha</button></>}
          </div>
        </>}
      {message && <p role="status" className="study-profile-message">{message}</p>}
    </dialog>
  </div>;
}
