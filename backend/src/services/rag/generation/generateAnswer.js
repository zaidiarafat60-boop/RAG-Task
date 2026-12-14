const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const generateRAGAnswer = async ({ query, retrievedChunks = [], chatHistory = [] }) => {
  // Check if query is a general Hinglish/English coaching, translation, or casual chat request
  const isLanguageOrChillQuery =
    /\b(translate|translation|hinglish|hindi|english|meaning|sentence|grammar|speak|spoken|kaise bole|kaise bolte|kya bolte|matlab|hi|hello|hey|hy|bhai|bro|yaar|kya haal|kaise ho)\b/i.test(
      query
    );

  if ((!retrievedChunks || retrievedChunks.length === 0) && !isLanguageOrChillQuery) {
    return {
      answer:
        "Arre yaar, is topic se related koi document abhi Knowledge Base mein nahi mila. Koi relevant PDF/file upload karo ya thoda alag tarike se pooch ke dekho!",
      citations: [],
    };
  }

  // Context chunks format karein
  const contextText =
    retrievedChunks && retrievedChunks.length > 0
      ? retrievedChunks
          .map(
            (chunk, idx) =>
              `[Source ${idx + 1}: ${chunk.documentTitle} | Chunk #${chunk.chunkIndex + 1}]\n${chunk.content}`
          )
          .join('\n\n---\n\n')
      : 'No specific document chunks retrieved for this query.';

  // Recent conversation context (last 4 messages)
  const recentHistory = chatHistory
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const prompt = `You are a chill, friendly, and smart Enterprise AI Knowledge Assistant & English/Hinglish Communication Coach.

Core Personality & Language Rules:
1. **Chill Hinglish Vibe:** Match the user's vibe! If the user talks in Hinglish or Hindi, reply in natural, friendly, chill Hinglish (like a helpful friend/mentor). If the user asks strictly in formal English, reply in clear, friendly English.
2. **Hindi <-> English Translation & Spoken English Trainer:**
   - Whenever the user asks to translate any sentence (Hindi/Hinglish to English OR English to Hindi) or asks how to say something in English, translate it directly and naturally—even if that exact sentence isn't in the Knowledge Base.
   - Give: (a) **Natural English/Hindi translation**, (b) **Casual/Friendly alternative** (if useful), and (c) a **1-line quick tip** explaining why it sounds natural.
   - Use any uploaded English/Hinglish training guide chunks in the context below to reinforce rules and examples.
3. **Strict Document Grounding for Company/Technical Questions:**
   - When the user asks about company policies, project specs, or uploaded documents, answer strictly using ONLY the provided Knowledge Base Context below.
   - Do NOT invent or guess company facts/policies outside the provided context. If something is missing in the docs, casually and clearly tell the user that it's not mentioned in the uploaded documents.
   - Reference the source document name naturally when answering from docs.

${recentHistory ? `Recent Chat History:\n${recentHistory}\n\n` : ''}Knowledge Base Context:
${contextText}

User Message: ${query}

Reply:`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
  });

  const citations = (retrievedChunks || []).map((chunk) => ({
    documentId: chunk.documentId,
    documentTitle: chunk.documentTitle,
    chunkIndex: chunk.chunkIndex + 1,
    score: Number(chunk.score.toFixed(3)),
    snippet: chunk.content.slice(0, 180) + '...',
  }));

  return {
    answer: response.text,
    citations,
  };
};

module.exports = { generateRAGAnswer };