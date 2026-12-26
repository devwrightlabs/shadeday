export interface PiSessionUser {
  uid: string;
  username: string;
  mode: 'pi_sdk' | 'preview_guest';
  signedInAt: string;
}

interface PiSdkWindow extends Window {
  Pi?: {
    init: (config: { version: '2.0'; sandbox?: boolean }) => void;
    authenticate: (
      scopes: string[],
      onIncompletePaymentFound: (payment: unknown) => void
    ) => Promise<{ user: { uid: string; username: string }; accessToken: string }>;
    createPayment: (
      paymentData: { amount: number; memo: string; metadata: Record<string, unknown> },
      callbacks: {
        onReadyForServerApproval: (paymentId: string) => void;
        onReadyForServerCompletion: (paymentId: string, txid: string) => void;
        onCancel: (paymentId: string) => void;
        onError: (error: Error, payment?: unknown) => void;
      }
    ) => void;
  };
}

const SESSION_KEY = 'shadeday_pi_session_v1';

export function isPiBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as PiSdkWindow).Pi);
}

export function isPiSandbox(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'sandbox.minepi.com' || document.referrer.includes('sandbox.minepi.com');
}

export function getSavedPiSession(): PiSessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PiSessionUser;
    return parsed?.username ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPiSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function signInWithPi(): Promise<PiSessionUser> {
  const win = typeof window !== 'undefined' ? (window as PiSdkWindow) : null;

  if (win?.Pi) {
    win.Pi.init(isPiSandbox() ? { version: '2.0', sandbox: true } : { version: '2.0' });
    const auth = await win.Pi.authenticate(['username', 'payments'], () => {
      // Server-side incomplete payment recovery handled via PegPay webhook
    });
    const session: PiSessionUser = {
      uid: auth.user.uid,
      username: auth.user.username,
      mode: 'pi_sdk',
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  // Graceful Pi Browser Escape-Hatch preview session outside Pi Browser
  const guestSession: PiSessionUser = {
    uid: `preview-${Date.now().toString(36)}`,
    username: 'pioneer_guest',
    mode: 'preview_guest',
    signedInAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(guestSession));
  } catch {
    // ignore
  }
  return guestSession;
}
