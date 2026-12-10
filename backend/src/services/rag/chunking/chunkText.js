// Text ko overlapping chunks mein todta hai taaki context beech mein na kate
const chunkText = (text, chunkSize = 800, overlap = 150) => {
  const cleanedText = text.replace(/\s+/g, ' ').trim();
  if (!cleanedText) return [];

  const chunks = [];
  let start = 0;

  while (start < cleanedText.length) {
    const end = Math.min(start + chunkSize, cleanedText.length);
    const chunk = cleanedText.slice(start, end).trim();

    if (chunk.length > 20) {
      chunks.push(chunk);
    }

    if (end === cleanedText.length) break;
    start += chunkSize - overlap;
  }

  return chunks;
};

module.exports = chunkText;