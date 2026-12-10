const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const extractTextFromFile = async (filePath, mimeType) => {
  const buffer = fs.readFileSync(filePath);

  if (mimeType === 'application/pdf') {
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    return result.text;
  }

  // TXT, Markdown, CSV, JSON ke liye
  return buffer.toString('utf-8');
};

module.exports = extractTextFromFile;