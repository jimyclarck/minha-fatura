import { useEffect, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthError('');

      if (!currentUser) {
        setProfileReady(false);
        setLoading(false);
        return;
      }

      const userPath = `users/${currentUser.uid}`;
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            ownerId: currentUser.uid,
            displayName: (currentUser.displayName || 'Minha Conta').slice(0, 100),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setProfileReady(true);
      } catch (error) {
        setAuthError('Não foi possível inicializar seu perfil no banco de dados.');
        try {
          handleFirestoreError(error, OperationType.WRITE, userPath);
        } catch {
          // Error logged via handleFirestoreError
        }
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  async function loginGoogle() {
    setAuthError('');
    return signInWithPopup(auth, googleProvider);
  }

  async function logout() {
    return signOut(auth);
  }

  async function deleteAccount(cleanupFirestoreData: () => Promise<void>) {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Usuário não autenticado.');
    }

    const lastSignInMs = currentUser.metadata?.lastSignInTime
      ? Date.parse(currentUser.metadata.lastSignInTime)
      : 0;
    if (!lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000) {
      await reauthenticateWithPopup(currentUser, googleProvider);
    }

    await cleanupFirestoreData();

    try {
      await deleteUser(currentUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('requires-recent-login')) {
        await reauthenticateWithPopup(currentUser, googleProvider);
        await deleteUser(currentUser);
      } else {
        throw err;
      }
    }
  }

  return { user, loading, profileReady, authError, loginGoogle, logout, deleteAccount };
}
