/**
 * Vercel Serverless Function (US region) that relays Driving License verification
 * requests to Google Gemini Vision API when the backend region is blocked by Gemini.
 */
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { apiKey, mimeType, base64Data, prompt } = req.body || {};
    const key = (apiKey || process.env.GEMINI_API_KEY || "").trim();

    if (!key || !mimeType || !base64Data || !prompt) {
      return res.status(400).json({ ok: false, message: "Missing required verification payload" });
    }

    const callModel = async (modelName) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(key)}`;

      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
        }),
      });

      const data = await r.json();
      if (!r.ok) {
        throw new Error(data?.error?.message || `HTTP ${r.status}`);
      }

      const text =
        data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const cleaned = (jsonMatch ? jsonMatch[0] : text)
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();
      const parsed = JSON.parse(cleaned);

      return {
        ok: true,
        engine: `gemini-vision:${modelName}`,
        isDrivingLicense: Boolean(parsed.isDrivingLicense),
        confidence: parsed.confidence || 0.9,
        reason:
          parsed.reason ||
          (parsed.isDrivingLicense
            ? "Valid Driving License verified by AI"
            : "Document rejected as not a Driving License"),
        extractedLicenseNumber: parsed.extractedLicenseNumber || null,
      };
    };

    const errors = [];
    const primaryModels = [
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
    ];

    for (const modelName of primaryModels) {
      try {
        const result = await callModel(modelName);
        return res.status(200).json(result);
      } catch (err) {
        errors.push(`${modelName}: ${err.message}`);
      }
    }

    // Dynamic fallback via ListModels
    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
    );
    if (listRes.ok) {
      const listData = await listRes.json();
      const available = (listData.models || [])
        .filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent") &&
            /flash/i.test(m.name || "")
        )
        .map((m) => m.name.replace(/^models\//, ""))
        .filter((m) => !primaryModels.includes(m))
        .sort((a, b) => b.localeCompare(a));

      for (const m of available.slice(0, 6)) {
        try {
          const result = await callModel(m);
          return res.status(200).json(result);
        } catch (err) {
          errors.push(`${m}: ${err.message}`);
        }
      }
    }

    return res.status(502).json({ ok: false, message: "All Gemini models failed", errors });
  } catch (error) {
    return res.status(500).json({ ok: false, message: error.message || "Relay error" });
  }
};
