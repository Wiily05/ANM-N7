import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  decryptPrivateKeysVault,
  encryptPrivateKeysVault,
  exportIdentityBackup,
  importIdentityBackup,
} from '../crypto/backup.js';
import {
  generateIdentityKeyPairs,
  importPrivatePemBundle,
  importRsaOaepPrivateKey,
  importRsaPssPrivateKey,
} from '../crypto/keys.js';
import { createMailPackage, inspectAndDecryptMail } from '../crypto/mail.js';
import { createDemoWorkspace } from '../data/demoSeed.js';

const STORAGE_KEY = 'anm_n7_mail_workspace_v1';

const MailContext = createContext(null);

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function savePersistedState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function MailProvider({ children }) {
  const persisted = useMemo(() => loadPersistedState(), []);

  const [identity, setIdentity] = useState(persisted?.identity || null);
  const [encryptedVault, setEncryptedVault] = useState(persisted?.encryptedVault || null);
  const [contacts, setContacts] = useState(persisted?.contacts || []);
  const [messages, setMessages] = useState(persisted?.messages || []);
  const [lastBackupAt, setLastBackupAt] = useState(persisted?.lastBackupAt || null);

  // Khóa riêng chỉ lưu trong RAM khi đã mở khóa
  const [privateKeys, setPrivateKeys] = useState(null);
  const [oaepPrivKeyObj, setOaepPrivKeyObj] = useState(null);
  const [pssPrivKeyObj, setPssPrivKeyObj] = useState(null);

  // Trạng thái điều hướng & UI
  const [activeView, setActiveView] = useState(persisted?.identity ? 'auth' : 'auth');
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [selectedMailId, setSelectedMailId] = useState(persisted?.messages?.[0]?.id || null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [composeDraft, setComposeDraft] = useState(null);
  const [darkMode, setDarkMode] = useState(false);

  // Cache kết quả giải mã & xác minh của từng thư theo id
  const [inspectedMap, setInspectedMap] = useState({});

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Đồng bộ dữ liệu an toàn xuống localStorage (khóa riêng luôn ở dạng mã hóa PBKDF2 + AES-GCM)
  useEffect(() => {
    if (!identity) return;
    savePersistedState({
      identity,
      encryptedVault,
      contacts,
      messages,
      lastBackupAt,
    });
  }, [identity, encryptedVault, contacts, messages, lastBackupAt]);

  const hydrateCryptoHandles = useCallback(async (privKeys) => {
    if (!privKeys) {
      setOaepPrivKeyObj(null);
      setPssPrivKeyObj(null);
      return;
    }
    const [oaep, pss] = await Promise.all([
      importRsaOaepPrivateKey(privKeys.encPrivatePem),
      importRsaPssPrivateKey(privKeys.sigPrivatePem),
    ]);
    setOaepPrivKeyObj(oaep);
    setPssPrivKeyObj(pss);
  }, []);

  const resolveSenderContact = useCallback(
    (senderEmail) => {
      const target = String(senderEmail || '').trim().toLowerCase();
      if (identity && identity.email.toLowerCase() === target) {
        return {
          name: identity.displayName || identity.email,
          email: identity.email,
          encPublicPem: identity.encPublicPem,
          sigPublicPem: identity.sigPublicPem,
          encFingerprint: identity.encFingerprint,
          sigFingerprint: identity.sigFingerprint,
          trust: 'trusted',
        };
      }
      return contacts.find((c) => c.email.toLowerCase() === target) || null;
    },
    [contacts, identity]
  );

  // Tự động giải mã & xác minh các thư khi đã mở khóa khóa riêng hoặc khi danh bạ thay đổi
  useEffect(() => {
    let cancelled = false;
    async function inspectAll() {
      if (!messages.length) {
        setInspectedMap({});
        return;
      }
      const next = {};
      for (const mail of messages) {
        if (mail.folder === 'drafts' || mail.folder === 'sent') {
          next[mail.id] = {
            ok: true,
            encrypted: mail.encrypted !== false,
            verified: mail.signed !== false,
            message: mail.plainPreview || null,
            payload: mail.packageData || null,
          };
          continue;
        }
        if (!oaepPrivKeyObj && !mail.packageData?.unencrypted) {
          next[mail.id] = { ok: false, locked: true };
          continue;
        }
        const res = await inspectAndDecryptMail(mail.packageData, oaepPrivKeyObj, resolveSenderContact);
        next[mail.id] = res;
      }
      if (!cancelled) {
        setInspectedMap(next);
      }
    }
    inspectAll();
    return () => {
      cancelled = true;
    };
  }, [messages, oaepPrivKeyObj, resolveSenderContact]);

  const registerNewIdentity = useCallback(
    async ({ email, displayName, passphrase, modulusLength = 2048, seedDemo = false, autoEnter = true }) => {
      if (seedDemo) {
        const demo = await createDemoWorkspace(passphrase, modulusLength);
        const finalIdentity = {
          ...demo.identity,
          email: email || demo.identity.email,
          displayName: displayName || demo.identity.displayName,
        };
        const vault = await encryptPrivateKeysVault(demo.privateKeys, passphrase);
        setIdentity(finalIdentity);
        setEncryptedVault(vault);
        setPrivateKeys(demo.privateKeys);
        await hydrateCryptoHandles(demo.privateKeys);
        setContacts(demo.contacts);
        setMessages(demo.messages);
        setSelectedMailId(demo.messages[0]?.id || null);
        setLastBackupAt('18/12/2026 · 08:40');
        setActiveFolder('inbox');
        if (autoEnter) setActiveView('inbox');
        return { identity: finalIdentity, privateKeys: demo.privateKeys };
      }

      const generated = await generateIdentityKeyPairs(modulusLength);
      const newIdentity = {
        email: email.trim().toLowerCase(),
        displayName: (displayName || email.split('@')[0]).trim(),
        modulusLength,
        createdAt: new Date().toLocaleDateString('vi-VN'),
        createdIso: new Date().toISOString(),
        encPublicPem: generated.encPublicPem,
        sigPublicPem: generated.sigPublicPem,
        encFingerprint: generated.encFingerprint,
        sigFingerprint: generated.sigFingerprint,
      };
      const priv = {
        encPrivatePem: generated.encPrivatePem,
        sigPrivatePem: generated.sigPrivatePem,
      };
      const vault = await encryptPrivateKeysVault(priv, passphrase);
      setIdentity(newIdentity);
      setEncryptedVault(vault);
      setPrivateKeys(priv);
      await hydrateCryptoHandles(priv);
      setContacts([]);
      setMessages([]);
      setSelectedMailId(null);
      setActiveFolder('inbox');
      if (autoEnter) setActiveView('inbox');
      return { identity: newIdentity, privateKeys: priv };
    },
    [hydrateCryptoHandles]
  );

  const loginWithPrivateFile = useCallback(
    async ({ email, passphrase, fileText }) => {
      const trimmed = (fileText || '').trim();
      if (!trimmed) {
        throw new Error('Nội dung tệp khóa riêng đang trống.');
      }
      if (trimmed.startsWith('{') || trimmed.includes('-----BEGIN ANM-N7 IDENTITY BACKUP-----')) {
        const restored = await importIdentityBackup(trimmed, passphrase);
        setIdentity(restored.identity);
        if (restored.privateKeys) {
          const vault = await encryptPrivateKeysVault(restored.privateKeys, passphrase);
          setEncryptedVault(vault);
          setPrivateKeys(restored.privateKeys);
          await hydrateCryptoHandles(restored.privateKeys);
        }
        setContacts(restored.contacts || []);
        setActiveFolder('inbox');
        setActiveView('inbox');
        return restored.identity;
      }

      const parsed = await importPrivatePemBundle(trimmed);
      const cleanEmail = (email || identity?.email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Vui lòng nhập địa chỉ email hợp lệ.');
      }
      const nextIdentity = {
        email: cleanEmail,
        displayName: identity?.email === cleanEmail ? identity.displayName : cleanEmail.split('@')[0],
        modulusLength: parsed.modulusLength,
        createdAt: identity?.email === cleanEmail ? identity.createdAt : new Date().toLocaleDateString('vi-VN'),
        createdIso: new Date().toISOString(),
        encPublicPem: parsed.encPublicPem,
        sigPublicPem: parsed.sigPublicPem,
        encFingerprint: parsed.encFingerprint,
        sigFingerprint: parsed.sigFingerprint,
      };
      const priv = {
        encPrivatePem: parsed.encPrivatePem,
        sigPrivatePem: parsed.sigPrivatePem,
      };
      const vault = await encryptPrivateKeysVault(priv, passphrase);
      setIdentity(nextIdentity);
      setEncryptedVault(vault);
      setPrivateKeys(priv);
      await hydrateCryptoHandles(priv);
      setActiveFolder('inbox');
      setActiveView('inbox');
      return nextIdentity;
    },
    [hydrateCryptoHandles, identity]
  );

  const unlockIdentity = useCallback(
    async (passphrase) => {
      if (!encryptedVault) {
        throw new Error('Không tìm thấy kho khóa đã lưu.');
      }
      const decrypted = await decryptPrivateKeysVault(encryptedVault, passphrase);
      await hydrateCryptoHandles(decrypted);
      setPrivateKeys(decrypted);
      setActiveView('inbox');
      return decrypted;
    },
    [encryptedVault, hydrateCryptoHandles]
  );

  const lockSession = useCallback(() => {
    setPrivateKeys(null);
    setOaepPrivKeyObj(null);
    setPssPrivKeyObj(null);
    setActiveView('auth');
  }, []);

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setIdentity(null);
    setEncryptedVault(null);
    setPrivateKeys(null);
    setOaepPrivKeyObj(null);
    setPssPrivKeyObj(null);
    setContacts([]);
    setMessages([]);
    setSelectedMailId(null);
    setInspectedMap({});
    setActiveView('auth');
  }, []);

  const sendSecureMail = useCallback(
    async ({ to, subject, body, attachments = [], enableEncrypt = true, enableSign = true, recipientPublicPemOverride = '' }) => {
      if (!identity) throw new Error('Chưa có danh tính người gửi.');
      const recipientEmail = to.trim().toLowerCase();
      const contact = resolveSenderContact(recipientEmail);
      const recipientEncPem = recipientPublicPemOverride.trim() || contact?.encPublicPem;

      const timestamp = new Date().toISOString();
      const plainMessage = {
        from: identity.email,
        fromName: identity.displayName,
        to: recipientEmail,
        subject: subject.trim(),
        body,
        timestamp,
        senderFingerprint: identity.sigFingerprint,
        attachments,
      };

      let packageData;
      if (enableEncrypt) {
        if (!recipientEncPem) {
          throw new Error(`Không tìm thấy khóa công khai của ${recipientEmail}. Vui lòng nhập khóa công khai trước khi mã hóa.`);
        }
        if (enableSign && !pssPrivKeyObj) {
          throw new Error('Khóa riêng ký số đang bị khóa. Vui lòng mở khóa phiên làm việc.');
        }
        packageData = await createMailPackage(
          plainMessage,
          recipientEncPem,
          enableSign ? pssPrivKeyObj : null
        );
      } else {
        packageData = {
          unencrypted: true,
          version: '1.0',
          format: 'PLAIN-UNVERIFIED',
          ...plainMessage,
        };
      }

      const sentRecord = {
        id: `mail-sent-${Date.now()}`,
        folder: 'sent',
        displayTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        from: identity.email,
        fromName: identity.displayName,
        to: recipientEmail,
        subject: plainMessage.subject,
        encrypted: enableEncrypt,
        signed: enableSign,
        plainPreview: plainMessage,
        packageData,
        unread: false,
      };

      const nextMessages = [sentRecord, ...messages];

      // Nếu người nhận chính là mình, tự động giao vào Hộp thư đến để người dùng kiểm chứng giải mã thật
      if (recipientEmail === identity.email.toLowerCase()) {
        nextMessages.unshift({
          ...sentRecord,
          id: `mail-inbox-${Date.now()}`,
          folder: 'inbox',
          unread: true,
        });
      }

      setMessages(nextMessages);
      return { sentRecord, packageData };
    },
    [identity, messages, pssPrivKeyObj, resolveSenderContact]
  );

  const saveDraftMail = useCallback(
    ({ to, subject, body }) => {
      if (!identity) return;
      const draftRecord = {
        id: `mail-draft-${Date.now()}`,
        folder: 'drafts',
        displayTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        from: identity.email,
        fromName: identity.displayName,
        to: to || '',
        subject: subject || '(Không có tiêu đề)',
        encrypted: false,
        signed: false,
        plainPreview: {
          from: identity.email,
          fromName: identity.displayName,
          to: to || '',
          subject: subject || '(Không có tiêu đề)',
          body: body || '',
          timestamp: new Date().toISOString(),
          attachments: [],
        },
        unread: false,
      };
      setMessages((prev) => [draftRecord, ...prev]);
      return draftRecord;
    },
    [identity]
  );

  const moveMailToFolder = useCallback((mailId, folder) => {
    setMessages((prev) => prev.map((m) => (m.id === mailId ? { ...m, folder } : m)));
  }, []);

  const importDecryptedMailToInbox = useCallback(
    (packageData, decryptedResult) => {
      const msg = decryptedResult.message;
      const newMail = {
        id: `mail-imported-${Date.now()}`,
        folder: 'inbox',
        displayTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        from: msg.from,
        fromName: msg.fromName || msg.from,
        to: msg.to,
        subject: msg.subject,
        packageData,
        unread: true,
      };
      setMessages((prev) => [newMail, ...prev]);
      setSelectedMailId(newMail.id);
      setActiveFolder('inbox');
      setActiveView('inbox');
      return newMail;
    },
    []
  );

  const upsertContactKey = useCallback((contactPayload) => {
    setContacts((prev) => {
      const emailLower = contactPayload.email.trim().toLowerCase();
      const idx = prev.findIndex((c) => c.email.toLowerCase() === emailLower);
      const updated = {
        id: idx >= 0 ? prev[idx].id : `contact-${Date.now()}`,
        name: contactPayload.name || (idx >= 0 ? prev[idx].name : emailLower.split('@')[0]),
        email: emailLower,
        encPublicPem: contactPayload.encPublicPem,
        sigPublicPem: contactPayload.sigPublicPem,
        encFingerprint: contactPayload.encFingerprint,
        sigFingerprint: contactPayload.sigFingerprint,
        trust: contactPayload.trust || 'trusted',
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...updated };
        return copy;
      }
      return [updated, ...prev];
    });
  }, []);

  const setContactTrust = useCallback((contactId, trust) => {
    setContacts((prev) => prev.map((c) => (c.id === contactId ? { ...c, trust } : c)));
  }, []);

  const deleteContact = useCallback((contactId) => {
    setContacts((prev) => prev.filter((c) => c.id !== contactId));
  }, []);

  const createBackupPackage = useCallback(
    async ({ includePrivate, includePublic, includeContacts, passphrase, format }) => {
      const result = await exportIdentityBackup({
        identity,
        privateKeys,
        contacts,
        includePrivate,
        includePublic,
        includeContacts,
        passphrase,
        format,
      });
      setLastBackupAt(new Date().toLocaleDateString('vi-VN') + ' · ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      return result;
    },
    [contacts, identity, privateKeys]
  );

  const restoreBackupPackage = useCallback(
    async ({ rawText, passphrase, mode = 'merge', vaultPassphrase }) => {
      const restored = await importIdentityBackup(rawText, passphrase);
      if (mode === 'replace' || !identity) {
        setIdentity(restored.identity);
        if (restored.privateKeys) {
          const newVault = await encryptPrivateKeysVault(restored.privateKeys, vaultPassphrase || passphrase);
          setEncryptedVault(newVault);
          setPrivateKeys(restored.privateKeys);
          await hydrateCryptoHandles(restored.privateKeys);
        }
        setContacts(restored.contacts || []);
      } else {
        // Gộp danh bạ khóa công khai mới vào danh bạ hiện tại
        setContacts((prev) => {
          const map = new Map(prev.map((c) => [c.email.toLowerCase(), c]));
          for (const c of restored.contacts || []) {
            if (!map.has(c.email.toLowerCase())) {
              map.set(c.email.toLowerCase(), c);
            }
          }
          return Array.from(map.values());
        });
        if (restored.privateKeys && restored.identity.email === identity.email) {
          const newVault = await encryptPrivateKeysVault(restored.privateKeys, vaultPassphrase || passphrase);
          setEncryptedVault(newVault);
          setPrivateKeys(restored.privateKeys);
          await hydrateCryptoHandles(restored.privateKeys);
        }
      }
      return restored;
    },
    [hydrateCryptoHandles, identity]
  );

  const counts = useMemo(() => {
    const inboxMails = messages.filter((m) => m.folder === 'inbox');
    let verifiedCount = 0;
    let invalidCount = 0;
    let missingKeyCount = 0;

    for (const m of inboxMails) {
      const res = inspectedMap[m.id];
      if (!res) continue;
      if (res.verified && res.encrypted) verifiedCount++;
      else if (res.missingKey) missingKeyCount++;
      else if (res.ok === false || res.verified === false) invalidCount++;
    }

    return {
      inbox: inboxMails.length,
      drafts: messages.filter((m) => m.folder === 'drafts').length,
      sent: messages.filter((m) => m.folder === 'sent').length,
      archive: messages.filter((m) => m.folder === 'archive').length,
      spam: messages.filter((m) => m.folder === 'spam').length,
      verifiedCount,
      invalidCount,
      missingKeyCount,
    };
  }, [inspectedMap, messages]);

  const value = {
    identity,
    encryptedVault,
    isUnlocked: Boolean(privateKeys && oaepPrivKeyObj && pssPrivKeyObj),
    privateKeys,
    oaepPrivKeyObj,
    pssPrivKeyObj,
    contacts,
    messages,
    inspectedMap,
    counts,
    lastBackupAt,
    activeView,
    setActiveView,
    activeFolder,
    setActiveFolder,
    selectedMailId,
    setSelectedMailId,
    globalSearch,
    setGlobalSearch,
    composeDraft,
    setComposeDraft,
    darkMode,
    setDarkMode,
    registerNewIdentity,
    unlockIdentity,
    loginWithPrivateFile,
    lockSession,
    resetAllData,
    sendSecureMail,
    saveDraftMail,
    moveMailToFolder,
    importDecryptedMailToInbox,
    resolveSenderContact,
    upsertContactKey,
    setContactTrust,
    deleteContact,
    createBackupPackage,
    restoreBackupPackage,
  };

  return <MailContext.Provider value={value}>{children}</MailContext.Provider>;
}

export function useMailStore() {
  const ctx = useContext(MailContext);
  if (!ctx) throw new Error('useMailStore phải được dùng bên trong MailProvider');
  return ctx;
}
