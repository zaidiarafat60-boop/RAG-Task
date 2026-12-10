const DocumentChunk = require('../../../models/DocumentChunk');
const { generateEmbedding } = require('../embeddings/embedder');

// Cosine Similarity calculate karne ka helper function
const cosineSimilarity = (vecA, vecB) => {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

// Retrieve top-K most relevant chunks within the user's Organization
const retrieveRelevantChunks = async ({ query, organizationId, knowledgeBaseId = null, topK = 5 }) => {
  // 1. User ke question ka vector embedding banayein
  const queryEmbedding = await generateEmbedding(query);

  // 2. Strict Tenant Filter (sirf current organization ke chunks fetch honge)
  const filter = { organizationId };
  if (knowledgeBaseId) {
    filter.knowledgeBaseId = knowledgeBaseId;
  }

  const chunks = await DocumentChunk.find(filter).lean();
  if (!chunks.length) return [];

  // 3. Har chunk ka similarity score nikal kar top K return karein
  const scoredChunks = chunks
    .map((chunk) => ({
      ...chunk,
      score: cosineSimilarity(queryEmbedding, chunk.embedding),
    }))
    .filter((chunk) => chunk.score > 0.35) // Low-relevance noise filter
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scoredChunks;
};

module.exports = { retrieveRelevantChunks };