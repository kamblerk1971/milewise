
import test from "node:test";
import assert from "node:assert/strict";
import { createLatestWriteQueue, readCacheEnvelope, writeCacheEnvelope } from "../src/services/syncQueue.js";

test("write queue runs one write at a time and keeps latest pending snapshot", async () => {
  const calls = [];
  let release;
  const queue = createLatestWriteQueue(async job => {
    calls.push(job.value);
    if (calls.length === 1) await new Promise(resolve => { release = resolve; });
    return job.value;
  });
  const first = queue.enqueue({ value: 1 });
  await new Promise(resolve => setTimeout(resolve, 0));
  const second = queue.enqueue({ value: 2 });
  const third = queue.enqueue({ value: 3 });
  assert.deepEqual(await second, { superseded: true });
  release();
  assert.equal(await first, 1);
  assert.equal(await third, 3);
  assert.deepEqual(calls, [1, 3]);
});
test("cache envelope persists dirty state and migrates legacy JSON cache", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key,value) => values.set(key,value) };
  writeCacheEnvelope(storage, "k", { data: { vehicles: [] }, dirty: true, baseRevision: 7 });
  assert.equal(readCacheEnvelope(storage, "k").baseRevision, 7);
  values.set("legacy", JSON.stringify({ vehicles: [{ id: "v1", name: "Car" }] }));
  const migrated = readCacheEnvelope(storage, "legacy");
  assert.equal(migrated.migrated, true);
  assert.equal(migrated.data.vehicles[0].id, "v1");
});

test("conflict rejects the latest queued write instead of leaving its promise pending", async () => {
  let rejectFirst;
  const conflict = Object.assign(new Error("conflict"), { code: "roadlog/conflict" });
  const queue = createLatestWriteQueue(async job => {
    if (job.value === "first") await new Promise((resolve, reject) => { rejectFirst = reject; });
    return job.value;
  });
  const first = queue.enqueue({ value: "first" });
  await new Promise(resolve => setTimeout(resolve, 0));
  const latest = queue.enqueue({ value: "latest" });
  rejectFirst(conflict);
  await assert.rejects(first, error => error.code === "roadlog/conflict");
  await assert.rejects(latest, error => error.code === "roadlog/conflict");
});
