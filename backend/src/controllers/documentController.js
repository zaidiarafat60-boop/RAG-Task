const fs = require('fs');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const KnowledgeBase = require('../models/KnowledgeBase');
const extractTextFromFile = require('../services/rag/ingestion/extractText');
const chunkText = require('../services/rag/chunking/chunkText');
const { generateEmbedding } = require('../services/rag/embeddings/embedder');

// @desc    Upload & Process Document into Vector Chunks
// @route   POST /api/documents/upload
const uploadDocument = async (req, res) => {
  let docRecord;

  try {
    const { knowledgeBaseId, title } = req.body;

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a document file' });
    }
    if (!knowledgeBaseId) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ success: false, message: 'knowledgeBaseId is required' });
    }

    // Verify Knowledge Base belongs to user's organization
    const kb = await KnowledgeBase.findOne({
      _id: knowledgeBaseId,
      organizationId: req.user.organizationId,
    });
    if (!kb) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ success: false, message: 'Knowledge Base not found' });
    }

    // 1. Create Document metadata record
    docRecord = await Document.create({
      organizationId: req.user.organizationId,
      knowledgeBaseId,
      title: title || req.file.originalname,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      status: 'processing',
      uploadedBy: req.user._id,
    });

    // 2. Extract text & split into chunks
    const rawText = await extractTextFromFile(req.file.path, req.file.mimetype);
    const chunks = chunkText(rawText);

    if (chunks.length === 0) {
      docRecord.status = 'failed';
      docRecord.errorMessage = 'No readable text found in file';
      await docRecord.save();
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ success: false, message: 'No readable text found in file' });
    }

    // 3. Generate Gemini Embeddings for each chunk & save
    const chunkDocs = [];
    for (let i = 0; i < chunks.length; i++) {
      const embedding = await generateEmbedding(chunks[i]);
      chunkDocs.push({
        organizationId: req.user.organizationId,
        knowledgeBaseId,
        documentId: docRecord._id,
        documentTitle: docRecord.title,
        chunkIndex: i,
        content: chunks[i],
        embedding,
      });
    }

    await DocumentChunk.insertMany(chunkDocs);

    // 4. Mark Document as completed & clean up temp file
    docRecord.status = 'completed';
    docRecord.chunkCount = chunkDocs.length;
    await docRecord.save();
    fs.unlinkSync(req.file.path);

    res.status(201).json({
      success: true,
      message: `Document processed into ${chunkDocs.length} vector chunks`,
      data: docRecord,
    });
  } catch (error) {
    if (docRecord) {
      docRecord.status = 'failed';
      docRecord.errorMessage = error.message;
      await docRecord.save();
    }
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get Documents (optionally filtered by knowledgeBaseId)
// @route   GET /api/documents
const getDocuments = async (req, res) => {
  try {
    const filter = { organizationId: req.user.organizationId };
    if (req.query.knowledgeBaseId) {
      filter.knowledgeBaseId = req.query.knowledgeBaseId;
    }

    const documents = await Document.find(filter)
      .populate('knowledgeBaseId', 'name')
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: documents.length, data: documents });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete Document & its Vector Chunks
// @route   DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    await DocumentChunk.deleteMany({ documentId: document._id });
    await document.deleteOne();

    res.status(200).json({ success: true, message: 'Document and its embeddings deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { uploadDocument, getDocuments, deleteDocument };