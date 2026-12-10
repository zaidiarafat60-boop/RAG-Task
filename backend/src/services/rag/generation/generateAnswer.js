const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const generateRAGAnswer = async ({ query, retrievedChunks, chatHistory = [] }) => {
  if (!retrievedChunks || retrievedChunks.length === 0) {
    return {
      answer:
        "I couldn't find any relevant information in your organization's knowledge base to answer this question. Please try uploading relevant documents or rephrasing your query.",
      citations: [],
    };
  }

  // Context chunks format karein
  const contextText = retrievedChunks
    .map(
      (chunk, idx) =>
        `[Source ${idx + 1}: ${chunk.documentTitle} | Chunk #${chunk.chunkIndex + 1}]\n${chunk.content}`
    )
    .join('\n\n---\n\n');

  // Recent conversation context (last 4 messages)
  const recentHistory = chatHistory
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Employee' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const prompt = `You are an Enterprise AI Knowledge Assistant. Answer the employee's question strictly using ONLY the provided company context below.
Rules:
1. Do NOT invent or assume facts outside the provided context.
2. If the answer is partially available, state what is found and what is missing.
3. Reference the source document name naturally when helpful (e.g., according to [Document Name]).
4. Keep the response clear, structured, and professional.

${recentHistory ? `Recent Chat History:\n${recentHistory}\n\n` : ''}Company Knowledge Base Context:
${contextText}

Employee Question: ${query}

Answer:`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
  });

  const citations = retrievedChunks.map((chunk) => ({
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