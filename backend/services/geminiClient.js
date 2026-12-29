async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY tanımlı değil');
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } },
      }),
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) {
    // Only the reason code: Google's message can contain the API key itself.
    const { error } = await response.json().catch(() => ({}));
    const reason = error?.details?.find((detail) => detail.reason)?.reason ?? error?.status ?? 'neden bilinmiyor';
    throw new Error(`Gemini API hatası: ${response.status} ${reason}`);
  }

  const body = await response.json();
  const text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini geçersiz cevap döndü');
  }

  return text;
}

module.exports = { callGemini };
