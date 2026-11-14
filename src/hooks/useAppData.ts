import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ExtractedInvoiceDraft,
  Invoice,
  InvoiceItem,
  Person,
} from '../types/invoice';

function sanitizeId(raw?: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 128) : crypto.randomUUID();
}

export function useAppData(
  uid: string | undefined,
  profileReady: boolean,
  selectedInvoiceId: string | null
) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [itemsByInvoice, setItemsByInvoice] = useState<Record<string, InvoiceItem[]>>({});
  const [loadingData, setLoadingData] = useState(true);
  const [errorData, setErrorData] = useState('');

  useEffect(() => {
    if (!uid || !profileReady) {
      setPeople([]);
      setInvoices([]);
      setItemsByInvoice({});
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setErrorData('');

    const peoplePath = `users/${uid}/people`;
    const invoicesPath = `users/${uid}/invoices`;

    const qPeople = query(collection(db, 'users', uid, 'people'), where('ownerId', '==', uid));
    const qInvoices = query(collection(db, 'users', uid, 'invoices'), where('ownerId', '==', uid));

    const unsubPeople = onSnapshot(
      qPeople,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Person, 'id'>) }))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        setPeople(list);
      },
      (err) => {
        setErrorData('Erro ao sincronizar lista de pessoas.');
        handleFirestoreError(err, OperationType.LIST, peoplePath);
      }
    );

    const unsubInvoices = onSnapshot(
      qInvoices,
      async (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))
          .sort((a, b) => b.mesReferencia.localeCompare(a.mesReferencia));
        setInvoices(list);
        setLoadingData(false);

        // Hydrate summaries for history list
        for (const inv of list) {
          const itemsPath = `users/${uid}/invoices/${inv.id}/items`;
          try {
            const qItems = query(
              collection(db, 'users', uid, 'invoices', inv.id, 'items'),
              where('ownerId', '==', uid)
            );
            const itemsSnap = await getDocs(qItems);
            const loaded = itemsSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceItem, 'id'>) }))
              .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
            setItemsByInvoice((prev) => ({ ...prev, [inv.id]: loaded }));
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, itemsPath);
          }
        }
      },
      (err) => {
        setErrorData('Erro ao carregar histórico de faturas.');
        setLoadingData(false);
        handleFirestoreError(err, OperationType.LIST, invoicesPath);
      }
    );

    return () => {
      unsubPeople();
      unsubInvoices();
    };
  }, [uid, profileReady]);

  // Real-time listener on currently selected invoice's items
  useEffect(() => {
    if (!uid || !profileReady || !selectedInvoiceId) return;
    const itemsPath = `users/${uid}/invoices/${selectedInvoiceId}/items`;
    const qItems = query(
      collection(db, 'users', uid, 'invoices', selectedInvoiceId, 'items'),
      where('ownerId', '==', uid)
    );

    const unsubItems = onSnapshot(
      qItems,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceItem, 'id'>) }))
          .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
        setItemsByInvoice((prev) => ({ ...prev, [selectedInvoiceId]: list }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, itemsPath);
      }
    );

    return unsubItems;
  }, [uid, profileReady, selectedInvoiceId]);

  const addPerson = useCallback(
    async (input: { nome: string; parentesco: string; cor: string }) => {
      if (!uid) return;
      const personId = sanitizeId();
      const path = `users/${uid}/people/${personId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'people', personId), {
          ownerId: uid,
          nome: input.nome.trim().slice(0, 80),
          parentesco: input.parentesco.trim().slice(0, 60),
          cor: /^#[0-9A-Fa-f]{6}$/.test(input.cor) ? input.cor : '#2563EB',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const removePerson = useCallback(
    async (personId: string) => {
      if (!uid) return;
      const path = `users/${uid}/people/${personId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'people', personId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const createInvoice = useCallback(
    async (draft: ExtractedInvoiceDraft): Promise<string> => {
      if (!uid) throw new Error('Usuário não autenticado.');
      const invoiceId = sanitizeId();
      const invoicePath = `users/${uid}/invoices/${invoiceId}`;
      const hasTotal = draft.valorTotalInformado.trim() !== '' && !Number.isNaN(Number(draft.valorTotalInformado));
      const parsedTotal = hasTotal ? Number(draft.valorTotalInformado) : 0;

      try {
        const batch = writeBatch(db);
        const invoiceRef = doc(db, 'users', uid, 'invoices', invoiceId);
        batch.set(invoiceRef, {
          ownerId: uid,
          titulo: (draft.titulo.trim() || 'Fatura do Cartão').slice(0, 120),
          bancoEmissor: (draft.bancoEmissor || '').trim().slice(0, 80),
          mesReferencia: /^\d{4}-\d{2}$/.test(draft.mesReferencia)
            ? draft.mesReferencia
            : new Date().toISOString().slice(0, 7),
          dataVencimento: /^\d{4}-\d{2}-\d{2}$/.test(draft.dataVencimento)
            ? draft.dataVencimento
            : '',
          valorTotalInformado: parsedTotal,
          hasValorTotalInformado: hasTotal,
          pagamentoMinimo: Number(draft.pagamentoMinimo || 0),
          saldoAnterior: Number(draft.saldoAnterior || 0),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Firestore writeBatch limit is 500 ops; chunk if needed
        const items = draft.lancamentos || [];
        const firstChunk = items.slice(0, 400);
        for (const item of firstChunk) {
          const itemId = sanitizeId(item.id);
          const itemRef = doc(db, 'users', uid, 'invoices', invoiceId, 'items', itemId);
          batch.set(itemRef, {
            ownerId: uid,
            invoiceId,
            data: /^\d{4}-\d{2}-\d{2}$/.test(item.data) ? item.data : '',
            estabelecimento: (item.estabelecimento.trim() || 'Ilegível - verificar').slice(0, 160),
            descricao: (item.descricao || '').trim().slice(0, 260),
            valor: Math.max(0, Number(item.valor || 0)),
            valorIlegivel: Boolean(item.valorIlegivel),
            tipo: item.tipo || 'compra',
            parcelaAtual: Math.max(0, Math.trunc(Number(item.parcelaAtual || 0))),
            totalParcelas: Math.max(0, Math.trunc(Number(item.totalParcelas || 0))),
            responsavelId: item.responsavelId ? sanitizeId(item.responsavelId) : '',
            confiancaBaixa: Boolean(item.confiancaBaixa),
            observacao: (item.observacao || '').trim().slice(0, 260),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();

        for (let i = 400; i < items.length; i += 400) {
          const extraBatch = writeBatch(db);
          for (const item of items.slice(i, i + 400)) {
            const itemId = sanitizeId(item.id);
            const itemRef = doc(db, 'users', uid, 'invoices', invoiceId, 'items', itemId);
            extraBatch.set(itemRef, {
              ownerId: uid,
              invoiceId,
              data: /^\d{4}-\d{2}-\d{2}$/.test(item.data) ? item.data : '',
              estabelecimento: (item.estabelecimento.trim() || 'Ilegível - verificar').slice(0, 160),
              descricao: (item.descricao || '').trim().slice(0, 260),
              valor: Math.max(0, Number(item.valor || 0)),
              valorIlegivel: Boolean(item.valorIlegivel),
              tipo: item.tipo || 'compra',
              parcelaAtual: Math.max(0, Math.trunc(Number(item.parcelaAtual || 0))),
              totalParcelas: Math.max(0, Math.trunc(Number(item.totalParcelas || 0))),
              responsavelId: item.responsavelId ? sanitizeId(item.responsavelId) : '',
              confiancaBaixa: Boolean(item.confiancaBaixa),
              observacao: (item.observacao || '').trim().slice(0, 260),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await extraBatch.commit();
        }

        return invoiceId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, invoicePath);
      }
    },
    [uid]
  );

  const updateInvoiceMetadata = useCallback(
    async (
      invoiceId: string,
      updates: Partial<
        Pick<
          Invoice,
          | 'titulo'
          | 'bancoEmissor'
          | 'mesReferencia'
          | 'dataVencimento'
          | 'valorTotalInformado'
          | 'hasValorTotalInformado'
          | 'pagamentoMinimo'
          | 'saldoAnterior'
        >
      >
    ) => {
      if (!uid) return;
      const path = `users/${uid}/invoices/${invoiceId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'invoices', invoiceId), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      if (!uid) return;
      const path = `users/${uid}/invoices/${invoiceId}`;
      try {
        const itemsSnap = await getDocs(
          query(
            collection(db, 'users', uid, 'invoices', invoiceId, 'items'),
            where('ownerId', '==', uid)
          )
        );

        const docs = itemsSnap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = writeBatch(db);
          for (const d of docs.slice(i, i + 400)) {
            batch.delete(d.ref);
          }
          await batch.commit();
        }

        await deleteDoc(doc(db, 'users', uid, 'invoices', invoiceId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const assignItemResponsible = useCallback(
    async (invoiceId: string, itemId: string, responsavelId: string) => {
      if (!uid) return;
      const path = `users/${uid}/invoices/${invoiceId}/items/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'invoices', invoiceId, 'items', itemId), {
          responsavelId: responsavelId ? sanitizeId(responsavelId) : '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const upsertInvoiceItem = useCallback(
    async (invoiceId: string, item: InvoiceItem, isNew: boolean) => {
      if (!uid) return;
      const itemId = sanitizeId(item.id);
      const path = `users/${uid}/invoices/${invoiceId}/items/${itemId}`;
      const payload = {
        data: /^\d{4}-\d{2}-\d{2}$/.test(item.data) ? item.data : '',
        estabelecimento: (item.estabelecimento.trim() || 'Ilegível - verificar').slice(0, 160),
        descricao: (item.descricao || '').trim().slice(0, 260),
        valor: Math.max(0, Number(item.valor || 0)),
        valorIlegivel: Boolean(item.valorIlegivel),
        tipo: item.tipo,
        parcelaAtual: Math.max(0, Math.trunc(Number(item.parcelaAtual || 0))),
        totalParcelas: Math.max(0, Math.trunc(Number(item.totalParcelas || 0))),
        responsavelId: item.responsavelId ? sanitizeId(item.responsavelId) : '',
        confiancaBaixa: Boolean(item.confiancaBaixa),
        observacao: (item.observacao || '').trim().slice(0, 260),
        updatedAt: serverTimestamp(),
      };

      try {
        const ref = doc(db, 'users', uid, 'invoices', invoiceId, 'items', itemId);
        if (isNew) {
          await setDoc(ref, {
            ...payload,
            ownerId: uid,
            invoiceId,
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, payload);
        }
      } catch (err) {
        handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteInvoiceItem = useCallback(
    async (invoiceId: string, itemId: string) => {
      if (!uid) return;
      const path = `users/${uid}/invoices/${invoiceId}/items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'invoices', invoiceId, 'items', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const deleteAllUserData = useCallback(async () => {
    if (!uid) return;
    const userPath = `users/${uid}`;

    try {
      const invoicesSnap = await getDocs(
        query(collection(db, 'users', uid, 'invoices'), where('ownerId', '==', uid))
      );

      for (const invDoc of invoicesSnap.docs) {
        const itemsSnap = await getDocs(
          query(
            collection(db, 'users', uid, 'invoices', invDoc.id, 'items'),
            where('ownerId', '==', uid)
          )
        );
        for (let i = 0; i < itemsSnap.docs.length; i += 400) {
          const batch = writeBatch(db);
          for (const itemDoc of itemsSnap.docs.slice(i, i + 400)) {
            batch.delete(itemDoc.ref);
          }
          await batch.commit();
        }
      }

      for (let i = 0; i < invoicesSnap.docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const invDoc of invoicesSnap.docs.slice(i, i + 400)) {
          batch.delete(invDoc.ref);
        }
        await batch.commit();
      }

      const peopleSnap = await getDocs(
        query(collection(db, 'users', uid, 'people'), where('ownerId', '==', uid))
      );
      for (let i = 0; i < peopleSnap.docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const personDoc of peopleSnap.docs.slice(i, i + 400)) {
          batch.delete(personDoc.ref);
        }
        await batch.commit();
      }

      await deleteDoc(doc(db, 'users', uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, userPath);
    }
  }, [uid]);

  return {
    people,
    invoices,
    itemsByInvoice,
    loadingData,
    errorData,
    addPerson,
    removePerson,
    createInvoice,
    updateInvoiceMetadata,
    deleteInvoice,
    assignItemResponsible,
    upsertInvoiceItem,
    deleteInvoiceItem,
    deleteAllUserData,
  };
}
