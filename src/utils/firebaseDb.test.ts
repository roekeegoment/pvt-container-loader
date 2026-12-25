import test from 'node:test';
import assert from 'node:assert/strict';
import { db, DEFAULT_SKUS, mergeSKUsWithDefaults, buildNewSKUDocId, type SKUItem } from './firebaseDb.ts';

test('Firestore client connects to the configured Enterprise database ID instead of (default)', () => {
  const internalDb = db as unknown as { _databaseId?: { database?: string; projectId?: string } };
  assert.equal(
    internalDb._databaseId?.database,
    'ai-studio-containerpalletl-60360ccd-1368-4892-969b-8f60127a267f',
    'Expected getFirestore() to target the named database configured in firebase-applet-config.json'
  );
});

test('mergeSKUsWithDefaults keeps new SKU with same skuCode as a default SKU without overwriting default', () => {
  const defaultItem = DEFAULT_SKUS[0]; // e.g. s12, skuCode: "12/425 SQ"
  const newDbSku: SKUItem = {
    id: 'custom_new_doc_id_1',
    skuCode: defaultItem.skuCode,
    name: 'New Variant of Default SKU',
    length: 35,
    width: 27,
    height: 10,
    weight: 6.5,
    category: 'SQ',
  };

  const merged = mergeSKUsWithDefaults([newDbSku]);
  assert.equal(merged.length, DEFAULT_SKUS.length + 1);
  assert.ok(merged.some((s) => s.id === defaultItem.id && s.name === defaultItem.name));
  assert.ok(merged.some((s) => s.id === newDbSku.id && s.name === newDbSku.name));
});

test('mergeSKUsWithDefaults updates existing default SKU when document id matches', () => {
  const defaultItem = DEFAULT_SKUS[0];
  const editedDefault: SKUItem = {
    ...defaultItem,
    name: 'Updated Default Name',
    weight: 7.25,
  };

  const merged = mergeSKUsWithDefaults([editedDefault]);
  assert.equal(merged.length, DEFAULT_SKUS.length);
  const found = merged.find((s) => s.id === defaultItem.id);
  assert.equal(found?.name, 'Updated Default Name');
  assert.equal(found?.weight, 7.25);
});

test('buildNewSKUDocId never produces Firestore reserved __...__ IDs and produces unique IDs for Thai SKU codes', () => {
  const id1 = buildNewSKUDocId('สินค้า');
  const id2 = buildNewSKUDocId('กล่อง1');
  const id3 = buildNewSKUDocId('สินค้า');

  for (const id of [id1, id2, id3]) {
    assert.ok(id.length > 0, 'Document ID must not be empty');
    assert.ok(!/^__.*__$/.test(id), `Document ID "${id}" must not match Firestore reserved __.*__ pattern`);
    assert.ok(!id.includes('/'), `Document ID "${id}" must not contain slash`);
  }
  assert.notEqual(id1, id2, 'Different Thai SKU codes must not collide');
  assert.notEqual(id1, id3, 'Two newly created SKUs must not overwrite each other');
});
