const ChatSession = require('../models/ChatSession');
const { retrieveRelevantChunks } = require('../services/rag/retrieval/vectorSearch');
const { generateRAGAnswer } = require('../services/rag/generation/generateAnswer');

// @desc    Ask a question to Enterprise Knowledge Base (RAG Query)
// @route   POST /api/chat/ask
const askQuestion = async (req, res) => {
  try {
    const startTime = Date.now();
    const { query, sessionId, knowledgeBaseId } = req.body;

    if (!query || !query.trim()) {
      return res.status(400).json({ success: false, message: 'Query is required' });
    }

    // 1. Existing session load karein ya naya create karein
    let session;
    if (sessionId) {
      session = await ChatSession.findOne({
        _id: sessionId,
        organizationId: req.user.organizationId,
        userId: req.user._id,
      });
    }

    if (!session) {
      session = await ChatSession.create({
        organizationId: req.user.organizationId,
        userId: req.user._id,
        knowledgeBaseId: knowledgeBaseId || null,
        title: query.slice(0, 50),
        messages: [],
      });
    }

    // 2. Semantic Search se top relevant chunks nikalna
    const retrievedChunks = await retrieveRelevantChunks({
      query,
      organizationId: req.user.organizationId,
      knowledgeBaseId: knowledgeBaseId || session.knowledgeBaseId || null,
      topK: 5,
    });

    // 3. Gemini se grounded answer aur citations generate karna
    const { answer, citations } = await generateRAGAnswer({
      query,
      retrievedChunks,
      chatHistory: session.messages,
    });

    // Response time calculate karna
    const responseTimeMs = Date.now() - startTime;
    const responseTimeSec = (responseTimeMs / 1000).toFixed(2);

    // 4. User message aur Assistant response save karna
    session.messages.push({ role: 'user', content: query });
    session.messages.push({
      role: 'assistant',
      content: answer,
      citations,
      responseTimeMs,
      responseTimeSec,
    });
    await session.save();

    res.status(200).json({
      success: true,
      data: {
        sessionId: session._id,
        title: session.title,
        answer,
        citations,
        responseTimeMs,
        responseTimeSec,
        messages: session.messages,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all Chat Sessions for logged-in user
// @route   GET /api/chat/sessions
const getChatSessions = async (req, res) => {
  try {
    const sessions = await ChatSession.find({
      organizationId: req.user.organizationId,
      userId: req.user._id,
    })
      .select('title knowledgeBaseId updatedAt createdAt')
      .sort({ updatedAt: -1 });

    res.status(200).json({ success: true, count: sessions.length, data: sessions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get Single Chat Session with full messages
// @route   GET /api/chat/sessions/:id
const getChatSessionById = async (req, res) => {
  try {
    const session = await ChatSession.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
      userId: req.user._id,
    });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Chat session not found' });
    }

    res.status(200).json({ success: true, data: session });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { askQuestion, getChatSessions, getChatSessionById };