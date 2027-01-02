import { useEffect, useRef, useState } from "react";
import { deleteObject, ref as storageRef } from "firebase/storage";
import { STORAGE_KEY, blankData, normalizeData, loadData } from "../models/roadlogModel.js";
import { subscribeToRoadlog, saveRoadlog } from "../services/roadlogRepository.js";
import { createLatestWriteQueue, readCacheEnvelope, writeCacheEnvelope } from "../services/syncQueue.js";
import { readAttachmentDeleteQueue, persistAttachmentDeleteQueue } from "../services/attachmentCleanup.js";

export function useRoadlogSync({ user, data, setData, storage }) {
  const [cloudReady, setCloudReady] = useState(false);
  const [dataReadyForUid, setDataReadyForUid] = useState(null);
  const [cloudRevision, setCloudRevision] = useState(0);
  const [syncStatus, setSyncStatus] = useState("Connecting");
  const lastCloudJson = useRef("");
  const localDirtyRef = useRef(false);
  const conflictRef = useRef(false);
  const pendingSaveJsonRef = useRef("");
  const writeQueueRef = useRef(null);
  const activeWriteIdsRef = useRef(new Set());
  const clientIdRef = useRef(crypto.randomUUID());
  const baseRevisionRef = useRef(0);
  const cloudRevisionRef = useRef(0);
  const cacheHydratedRef = useRef(false);
  const lastLocalCacheJsonRef = useRef("");
  const dataRef = useRef(data);
  const pendingAttachmentDeletesRef = useRef(new Set());
  useEffect(() => { dataRef.current = data; }, [data]);

  useEffect(() => {
    setData(blankData); setCloudReady(false); setDataReadyForUid(null); setCloudRevision(0); setSyncStatus("Connecting");
    localDirtyRef.current = false; conflictRef.current = false; pendingSaveJsonRef.current = "";
    cloudRevisionRef.current = 0; baseRevisionRef.current = 0; cacheHydratedRef.current = false;
    lastLocalCacheJsonRef.current = "";
    writeQueueRef.current?.close();
    writeQueueRef.current = createLatestWriteQueue(async job => {
      const writeId = `${clientIdRef.current}:${crypto.randomUUID()}`;
      activeWriteIdsRef.current.add(writeId);
      try { const result = await saveRoadlog(user.uid, job.data, cloudRevisionRef.current, writeId);
        cloudRevisionRef.current = result.revision;
        return { ...result, writeId, serialized: job.serialized }; }
      finally { setTimeout(() => activeWriteIdsRef.current.delete(writeId), 15000); }
    });
    const cacheKey = `roadlog-cache-${user.uid}`;
    pendingAttachmentDeletesRef.current = new Set(readAttachmentDeleteQueue(user.uid));
    const cachedEnvelope = readCacheEnvelope(localStorage, cacheKey);
    if (cachedEnvelope?.dirty) {
      localDirtyRef.current = true;
      baseRevisionRef.current = Number(cachedEnvelope.baseRevision || 0);
      setData(normalizeData(cachedEnvelope.data));
      setSyncStatus("Local changes need review");
    }
    const unsubscribe = subscribeToRoadlog(user.uid, snapshot => {
      cacheHydratedRef.current = true;
      const raw = snapshot.exists() ? (snapshot.val() || {}) : {};
      const revision = Number(raw?._meta?.revision || 0);
      const writeId = raw?._meta?.clientWriteId || null;
      cloudRevisionRef.current = revision; setCloudRevision(revision);
      if (snapshot.exists()) {
        const { _meta, ...payload } = raw;
        const incoming = normalizeData(payload);
        const incomingJson = JSON.stringify(incoming);
        const currentJson = JSON.stringify(dataRef.current);
        const ownWrite = Boolean(writeId && activeWriteIdsRef.current.has(writeId));
        if (ownWrite) {
          lastCloudJson.current = incomingJson; baseRevisionRef.current = revision;
          if (currentJson === incomingJson) { localDirtyRef.current = false; setSyncStatus("Synced"); }
        } else if (localDirtyRef.current) {
          if (revision > baseRevisionRef.current) {
            lastCloudJson.current = incomingJson;
            conflictRef.current = true; setSyncStatus("Conflict · choose local or cloud");
          } else {
            // The cloud is still at the cache's base revision: retain local edits.
            lastCloudJson.current = incomingJson;
            setSyncStatus("Saving local changes");
          }
        } else {
          lastCloudJson.current = incomingJson; lastLocalCacheJsonRef.current = incomingJson;
          baseRevisionRef.current = revision; setData(incoming); setSyncStatus("Synced");
        }
        const keepLocal = conflictRef.current || localDirtyRef.current;
        writeCacheEnvelope(localStorage, cacheKey, {
          data: keepLocal ? dataRef.current : incoming, dirty: keepLocal,
          baseRevision: baseRevisionRef.current, clientId: clientIdRef.current
        });
        localStorage.removeItem(STORAGE_KEY);
      } else if (localDirtyRef.current || cachedEnvelope?.dirty) {
        // The cloud is empty but this client has edits; never reset them on reconnect.
        conflictRef.current = true; setSyncStatus("Conflict · choose local or cloud");
      } else {
        const legacy = loadData();
        const hasLegacyData = ["vehicles","fuel","service","transactions"].some(key => Array.isArray(legacy[key]) && legacy[key].length > 0);
        const initial = cachedEnvelope?.data ? normalizeData(cachedEnvelope.data) : (hasLegacyData ? normalizeData(legacy) : blankData);
        setData(initial); baseRevisionRef.current = 0; localDirtyRef.current = true;
        writeCacheEnvelope(localStorage, cacheKey, { data: initial, dirty: true, baseRevision: 0, clientId: clientIdRef.current });
      }
      setCloudReady(true);
      setDataReadyForUid(user.uid);
    }, error => {
      console.error("Milewise cloud read failed:", error);
      const envelope = readCacheEnvelope(localStorage, cacheKey);
      setData(envelope?.data ? normalizeData(envelope.data) : blankData);
      localDirtyRef.current = Boolean(envelope?.dirty);
      baseRevisionRef.current = Number(envelope?.baseRevision || 0);
      cacheHydratedRef.current = true; setCloudReady(false); setDataReadyForUid(user.uid); setSyncStatus("Offline · local copy");
    });
    return () => { unsubscribe(); writeQueueRef.current?.close(); };
  }, [user.uid]);

  useEffect(() => {
    if (!cacheHydratedRef.current) return;
    const serialized = JSON.stringify(data);
    const cacheKey = `roadlog-cache-${user.uid}`;
    if (serialized !== lastCloudJson.current) localDirtyRef.current = true;
    writeCacheEnvelope(localStorage, cacheKey, {
      data, dirty: localDirtyRef.current, baseRevision: baseRevisionRef.current, clientId: clientIdRef.current
    });
    if (!cloudReady || conflictRef.current || !localDirtyRef.current) return;
    if (serialized === lastCloudJson.current) { localDirtyRef.current = false; setSyncStatus("Synced"); return; }
    setSyncStatus("Saving");
    const timeout = setTimeout(async () => {
      pendingSaveJsonRef.current = serialized;
      try {
        const result = await writeQueueRef.current.enqueue({ data, serialized, baseRevision: cloudRevisionRef.current });
        if (result?.superseded) return;
        cloudRevisionRef.current = result.revision; baseRevisionRef.current = result.revision;
        setCloudRevision(result.revision); lastCloudJson.current = serialized;
        lastLocalCacheJsonRef.current = serialized; pendingSaveJsonRef.current = "";
        if (JSON.stringify(dataRef.current) === serialized) {
          localDirtyRef.current = false;
          writeCacheEnvelope(localStorage, cacheKey, { data, dirty: false, baseRevision: result.revision, clientId: clientIdRef.current });
          setSyncStatus("Synced");
        } else setSyncStatus("Saving");
      } catch (error) {
        pendingSaveJsonRef.current = ""; console.error("Milewise cloud save failed:", error);
        if (error.code === "roadlog/conflict") { conflictRef.current = true; setSyncStatus("Conflict · choose local or cloud"); }
        else setSyncStatus("Offline · local copy");
      }
    }, 350);
    return () => clearTimeout(timeout);
  }, [data, cloudReady, user.uid]);

  const keepCloudCopy = () => {
    if (!lastCloudJson.current) { setToast("No cloud copy is available yet."); return; }
    const cloud = normalizeData(JSON.parse(lastCloudJson.current));
    conflictRef.current = false; localDirtyRef.current = false; baseRevisionRef.current = cloudRevisionRef.current;
    setData(cloud);
    writeCacheEnvelope(localStorage, `roadlog-cache-${user.uid}`, { data: cloud, dirty: false, baseRevision: baseRevisionRef.current, clientId: clientIdRef.current });
    setSyncStatus("Synced");
  };
  const keepLocalCopy = () => {
    if (!conflictRef.current) return;
    conflictRef.current = false; baseRevisionRef.current = cloudRevisionRef.current;
    localDirtyRef.current = true; setSyncStatus("Saving local copy");
    const local = dataRef.current;
    writeQueueRef.current.enqueue({ data: local, serialized: JSON.stringify(local), baseRevision: cloudRevisionRef.current })
      .then(result => {
        if (result?.superseded) return;
        cloudRevisionRef.current = result.revision; baseRevisionRef.current = result.revision;
        lastCloudJson.current = JSON.stringify(local); localDirtyRef.current = false;
        writeCacheEnvelope(localStorage, `roadlog-cache-${user.uid}`, { data: local, dirty: false, baseRevision: result.revision, clientId: clientIdRef.current });
        setCloudRevision(result.revision); setSyncStatus("Synced");
      }).catch(error => {
        conflictRef.current = true;
        setSyncStatus(error.code === "roadlog/conflict" ? "Conflict · choose local or cloud" : "Offline · local copy");
      });
  };
  useEffect(() => {
    if (syncStatus !== "Synced" || localDirtyRef.current || conflictRef.current || !storage || !pendingAttachmentDeletesRef.current.size) return;
    const referenced = new Set((data.service || []).map(record => record.attachmentPath).filter(Boolean));
    for (const path of [...pendingAttachmentDeletesRef.current]) {
      if (!path.startsWith(`users/${user.uid}/roadlog/`) || referenced.has(path)) continue;
      deleteObject(storageRef(storage, path)).then(() => {
        pendingAttachmentDeletesRef.current.delete(path);
        persistAttachmentDeleteQueue(user.uid, pendingAttachmentDeletesRef.current);
      }).catch(error => {
        if (error.code === "storage/object-not-found") {
          pendingAttachmentDeletesRef.current.delete(path);
          persistAttachmentDeleteQueue(user.uid, pendingAttachmentDeletesRef.current);
        } else console.warn("Queued attachment cleanup failed; will retry later.", error);
      });
    }
  }, [syncStatus, data.service, user.uid]);

  return { dataReady: dataReadyForUid === user.uid, cloudRevision, syncStatus, localDirtyRef, conflictRef, pendingAttachmentDeletesRef, keepCloudCopy, keepLocalCopy };
}
