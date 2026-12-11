import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import type { StudyUser } from './study-firebase';
import { studyFirebaseConfig, studyGoogleEnabled } from './study-firebase-config';
import {
  importGuestCompletions, setStudyAccountScope, subscribeStudyActivity,
  studyActivityRevision, getStudySyncStatus,
} from './study-profiles';
import './study-profiles.css';

type Client = typeof import('./study-firebase');
type Session = { user: StudyUser | null; loading: boolean; unavailable: boolean };
const configured = Boolean(studyFirebaseConfig);
const Account = createContext<null | {
  client?: Client;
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
    client,
    scope: current.loading ? 'loading' : uid ?? 'visitor',
    retry: () => setRestart(i => i + 1),
    getClient: configured ? loadClient : unavailable,
  }}>{children}</Account.Provider>;
}

export function useStudyAccount() {
  const context = useContext(Account);
  return context ?? {
    client: undefined, scope: 'visitor', user: null, loading: false, unavailable: false, retry: () => {}, getClient: unavailable,
  };
}

type Mode = 'signin' | 'signup' | 'reset';
function explain(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
  if (code === 'auth/account-exists-with-different-credential' || code === 'auth/credential-already-in-use')
    return 'Este e-mail já usa outro método de acesso. Entre com o método original para acessar seu histórico.';
  if (code === 'auth/popup-blocked') return 'A janela do Google foi bloqueada. Permita pop-ups neste site ou abra o Mapa no navegador e tente novamente.';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'A entrada com Google foi cancelada. Você pode tentar de novo ou entrar por e-mail.';
  if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/operation-not-allowed')
    return 'O acesso com Google não está disponível neste endereço ou navegador. Você pode entrar por e-mail.';
  if (code === 'auth/web-storage-unsupported' || code === 'auth/auth-domain-config-required')
    return 'O navegador não conseguiu abrir a sessão do Google. Abra o Mapa no navegador principal ou entre por e-mail.';
  if (code === 'auth/email-already-in-use') return 'Não foi possível criar a conta. Se já tiver cadastro, entre ou recupere sua senha.';
  if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') return 'Escolha uma senha mais forte.';
  if (code === 'auth/invalid-email') return 'Confira o formato do e-mail.';
  if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') return 'E-mail ou senha inválidos.';
  if (code === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde um pouco antes de tentar de novo.';
  if (code === 'auth/network-request-failed') return 'Confira sua conexão e tente novamente.';
  return 'Não foi possível concluir. Tente novamente.';
}

export default function StudyProfiles() {
  const { user, loading, unavailable, client, getClient, retry } = useStudyAccount();
  useStudyActivity();
  const sync = getStudySyncStatus();
  const online = useConnection();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [googlePending, setGooglePending] = useState(false);
  const [message, setMessage] = useState('');
  const [showImport, setShowImport] = useState(false);

  function choose(next: Mode) {
    setMode(next);
    setPassword('');
    setMessage('');
  }

  async function act(fn: (sdk: Client) => Promise<void>, useGoogle = false) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setMessage('');
    if (useGoogle) setGooglePending(true);
    // With the loaded SDK, call signInWithPopup within the actual button gesture.
    try { await fn(client ?? await getClient()); }
    catch (error) { setMessage(explain(error)); }
    finally { inFlight.current = false; setBusy(false); setGooglePending(false); }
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
          {studyGoogleEnabled && mode === 'signin' && <>
            <button className="study-profile-google" type="button" disabled={busy || !client}
              onClick={() => void act(sdk => sdk.enterStudyAccountWithGoogle(), true)}>
              <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" focusable="false">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.48-4.74 7.18l7.73 6A23.5 23.5 0 0 0 46.98 24.55Z" />
                <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.28-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.58 10.78Z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.72-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
              </svg>
              <span>{googlePending ? 'Aguardando o Google…' : 'Entrar com Google'}</span>
            </button>
            <p className="study-profile-divider">ou entre com e-mail</p>
          </>}
          <form className="study-profile-form" onSubmit={submit}>
            <label>E-mail<input required autoComplete="email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {mode !== 'reset' && <label>Senha<input required minLength={mode === 'signup' ? 8 : undefined}
              type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>}
            <button className="training-primary" disabled={busy} type="submit">{mode === 'signup' ? 'Criar conta' : mode === 'reset' ? 'Enviar link' : 'Entrar'}</button>
          </form>
          <div className="study-profile-actions">
            {mode !== 'signin' && <button className="training-secondary" type="button" onClick={() => choose('signin')}>Voltar para entrar</button>}
            {mode === 'signin' && <><button className="training-secondary" type="button" disabled={busy} onClick={() => choose('signup')}>Criar conta</button>
              <button className="training-secondary" type="button" disabled={busy} onClick={() => choose('reset')}>Esqueci a senha</button></>}
          </div>
        </>}
      {message && <p role="status" className="study-profile-message">{message}</p>}
    </dialog>
  </div>;
}
