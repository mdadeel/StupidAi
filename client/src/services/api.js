/**
 * Fine Print - Frontend API Client
 * Strictly adheres to TRD Part 2.7 contract
 */

const BASE_URL = '/api';

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${BASE_URL}/documents`, {
    method: 'POST',
    body: formData
  });

  const data = await res.json();
  if (!res.ok) {
    throw data.error || { message: 'Failed to upload document' };
  }
  return data;
}

export async function getDocuments() {
  const res = await fetch(`${BASE_URL}/documents`);
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to load documents' };
  return data;
}

export async function getDocument(id) {
  const res = await fetch(`${BASE_URL}/documents/${id}`);
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to load document' };
  return data;
}

export function getDocumentPdfUrl(id) {
  return `${BASE_URL}/documents/${id}/file`;
}

export async function askQuestion(id, question) {
  const res = await fetch(`${BASE_URL}/documents/${id}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question })
  });

  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to get answer' };
  return data;
}

export async function getQuestions(id) {
  const res = await fetch(`${BASE_URL}/documents/${id}/questions`);
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to load questions' };
  return data;
}

export async function triggerScan(id) {
  const res = await fetch(`${BASE_URL}/documents/${id}/scan`, {
    method: 'POST'
  });
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to start scan' };
  return data;
}

export async function getScanStatus(id) {
  const res = await fetch(`${BASE_URL}/documents/${id}/scan`);
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to check scan status' };
  return data;
}

export async function deleteDocument(id) {
  const res = await fetch(`${BASE_URL}/documents/${id}`, {
    method: 'DELETE'
  });
  const data = await res.json();
  if (!res.ok) throw data.error || { message: 'Failed to delete document' };
  return data;
}
