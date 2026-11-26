export interface ReceiptVerificationResult {
  detectedTotal: number | null;
  currencyFound: string;
  merchantName: string;
  detectedDate: string;
  confidence: 'high' | 'medium' | 'low';
  summary: string;
}

export async function verifyReceiptImageWithAi(
  params: {
    imageDataUrl: string;
    expectedAmount?: number;
    currency?: string;
  },
  signal?: AbortSignal
): Promise<ReceiptVerificationResult> {
  const res = await fetch('/api/verify-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      imageDataUrl: params.imageDataUrl,
      expectedAmount: params.expectedAmount,
      currency: params.currency,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ReceiptVerificationResult> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Receipt verification failed (${res.status})`);
  }

  return {
    detectedTotal:
      typeof data.detectedTotal === 'number' &&
      Number.isFinite(data.detectedTotal) &&
      data.detectedTotal > 0
        ? data.detectedTotal
        : null,
    currencyFound: String(data.currencyFound ?? '').trim(),
    merchantName: String(data.merchantName ?? '').trim(),
    detectedDate: String(data.detectedDate ?? '').trim(),
    confidence:
      data.confidence === 'high' ||
      data.confidence === 'medium' ||
      data.confidence === 'low'
        ? data.confidence
        : 'low',
    summary: String(data.summary ?? '').trim(),
  };
}
