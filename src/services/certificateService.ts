/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabase } from '../lib/supabase';

async function getAuthHeaders() {
  const supabase = getSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.access_token ? { 'Authorization': `Bearer ${session.access_token}` } : {})
  };
}

export interface Certificate {
  id: string;
  fullName: string;
  courseName: string;
  issueDate: string;
  status: 'valid' | 'revoked';
  issuer: string;
  pdfUrl?: string;
}

const MOCK_DATA: Record<string, Certificate> = {
  'CERT-10001': {
    id: 'CERT-10001',
    fullName: 'Alex Morgan',
    courseName: 'Advanced Project Leadership',
    issueDate: '2024-03-20',
    status: 'valid',
    issuer: 'Global Certification Authority'
  },
  'CERT-10002': {
    id: 'CERT-10002',
    fullName: 'David Moore',
    courseName: 'Cybersecurity Architecture',
    issueDate: '2023-11-15',
    status: 'revoked',
    issuer: 'Global Certification Authority'
  }
};

export async function verifyCertificate(id: string): Promise<Certificate | null> {
  const cleanId = id.trim();
  
  try {
    const response = await fetch('/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cleanId })
    });

    if (!response.ok) {
      if (response.status === 404) return null;
      const errorData = await response.json();
      throw new Error(errorData.error || 'Verification failed');
    }

    return await response.json();
  } catch (err: any) {
    console.error('Verification error:', err.message);
    throw err;
  }
}

export async function getAllCertificates(): Promise<Certificate[]> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/certificates', { headers });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to fetch certificates');
  }
  
  const data = await response.json();
  return data.map((item: any) => ({
    id: item.certificate_id,
    fullName: item.name,
    courseName: item.course,
    issueDate: item.issue_date,
    status: item.status,
    issuer: item.issuer || 'Global Certification Authority',
    pdfUrl: item.pdf_url
  }));
}

export async function createCertificate(cert: Omit<Certificate, 'pdfUrl'>, file?: File): Promise<void> {
  let pdf_url = '';

  if (file) {
    const supabase = getSupabase();
    const fileExt = file.name.split('.').pop();
    const fileName = `${cert.id}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const { error: uploadError } = await supabase.storage
      .from('pdfs')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) throw uploadError;
    
    const { data: { publicUrl } } = supabase.storage
      .from('pdfs')
      .getPublicUrl(fileName);
      
    pdf_url = publicUrl;
  }

  const payload = {
    certificate_id: cert.id,
    name: cert.fullName,
    course: cert.courseName,
    issue_date: cert.issueDate,
    status: cert.status,
    issuer: cert.issuer,
    pdf_url: pdf_url || null
  };

  const response = await fetch('/api/certificates', {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to create certificate');
  }
}

export async function updateCertificate(id: string, updates: Partial<Certificate>, file?: File): Promise<void> {
  const dbUpdates: any = {};
  
  if (updates.fullName) dbUpdates.name = updates.fullName;
  if (updates.courseName) dbUpdates.course = updates.courseName;
  if (updates.issueDate) dbUpdates.issue_date = updates.issueDate;
  if (updates.status) dbUpdates.status = updates.status;
  if (updates.issuer) dbUpdates.issuer = updates.issuer;

  if (file) {
    const supabase = getSupabase();
    const fileExt = file.name.split('.').pop();
    const fileName = `${id}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const { error: uploadError } = await supabase.storage
      .from('pdfs')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: true
      });

    if (uploadError) throw uploadError;
    
    const { data: { publicUrl } } = supabase.storage
      .from('pdfs')
      .getPublicUrl(fileName);
      
    dbUpdates.pdf_url = publicUrl;
  }

  const response = await fetch(`/api/certificates/${id}`, {
    method: 'PATCH',
    headers: await getAuthHeaders(),
    body: JSON.stringify(dbUpdates)
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to update certificate');
  }
}

export async function importMockData(): Promise<void> {
  const mockCerts = Object.values(MOCK_DATA);
  for (const cert of mockCerts) {
    await createCertificate(cert);
  }
}

export async function deleteCertificate(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`/api/certificates/${id}`, {
    method: 'DELETE',
    headers
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to delete certificate');
  }
}
