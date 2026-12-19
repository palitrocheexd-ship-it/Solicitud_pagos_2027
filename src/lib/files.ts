import * as DocumentPicker from 'expo-document-picker';
import { supabase } from './supabase';

export const ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'application/xml', 'text/xml'];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const BUCKET = 'documents';

export type PickedFile = { name: string; mimeType: string; size: number; uri: string; file?: File };

export async function pickDocument(): Promise<PickedFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED_MIME, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const mimeType = a.mimeType ?? 'application/octet-stream';
  if (!ALLOWED_MIME.includes(mimeType)) throw new Error('Formato no permitido. Usa PDF, XML, PNG o JPG.');
  if ((a.size ?? 0) > MAX_FILE_BYTES) throw new Error('El archivo excede 10 MB.');
  return { name: a.name, mimeType, size: a.size ?? 0, uri: a.uri, file: (a as { file?: File }).file };
}

const safeExt = (name: string) => (name.split('.').pop() ?? 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);

/** Sube un archivo a requests/{requestId}/{kind}-{timestamp}.{ext} y regresa la ruta. */
export async function uploadRequestFile(requestId: string, kind: 'factura' | 'comprobante', picked: PickedFile) {
  const path = `requests/${requestId}/${kind}-${Date.now()}.${safeExt(picked.name)}`;
  const body = picked.file ?? (await (await fetch(picked.uri)).blob());
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: picked.mimeType, upsert: false });
  if (error) throw error;
  return path;
}

/** URL firmada de corta duración: el bucket es privado. */
export async function getSignedUrl(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 5);
  if (error) throw error;
  return data.signedUrl;
}
