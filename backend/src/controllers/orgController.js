const User = require('../models/User');
const KnowledgeBase = require('../models/KnowledgeBase');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const ChatSession = require('../models/ChatSession');

// @desc    Add Employee / Knowledge Manager to Organization (Org Admin only)
// @route   POST /api/org/users
const addUserToOrg = async (req, res) => {
  try {
    const { name, email, password, role, departmentId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User with this email already exists' });
    }

    const allowedRoles = ['org_admin', 'knowledge_manager', 'employee'];
    const assignedRole = allowedRoles.includes(role) ? role : 'employee';

    const user = await User.create({
      name,
      email,
      password,
      role: assignedRole,
      departmentId: departmentId || 'General',
      organizationId: req.user.organizationId,
    });

    res.status(201).json({
      success: true,
      message: 'User added to organization',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all Users of current Organization
// @route   GET /api/org/users
const getOrgUsers = async (req, res) => {
  try {
    const users = await User.find({ organizationId: req.user.organizationId }).select('-password');
    res.status(200).json({ success: true, count: users.length, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create a Knowledge Base
// @route   POST /api/org/knowledge-bases
const createKnowledgeBase = async (req, res) => {
  try {
    const { name, description, department, accessControl } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Knowledge base name is required' });
    }

    const kb = await KnowledgeBase.create({
      organizationId: req.user.organizationId,
      name,
      description,
      department: department || 'General',
      accessControl: accessControl || 'all_employees',
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, data: kb });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all Knowledge Bases of current Organization
// @route   GET /api/org/knowledge-bases
const getKnowledgeBases = async (req, res) => {
  try {
    const kbs = await KnowledgeBase.find({ organizationId: req.user.organizationId })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: kbs.length, data: kbs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get Organization Analytics Summary
// @route   GET /api/org/analytics
const getOrgAnalytics = async (req, res) => {
  try {
    const orgId = req.user.organizationId;

    const [totalUsers, totalKBs, totalDocs, totalChunks, sessions] = await Promise.all([
      User.countDocuments({ organizationId: orgId }),
      KnowledgeBase.countDocuments({ organizationId: orgId }),
      Document.countDocuments({ organizationId: orgId }),
      DocumentChunk.countDocuments({ organizationId: orgId }),
      ChatSession.find({ organizationId: orgId }).select('messages'),
    ]);

    const totalQueries = sessions.reduce(
      (acc, s) => acc + s.messages.filter((m) => m.role === 'user').length,
      0
    );

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalKnowledgeBases: totalKBs,
        totalDocuments: totalDocs,
        totalVectorChunks: totalChunks,
        totalSessions: sessions.length,
        totalQueries,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  addUserToOrg,
  getOrgUsers,
  createKnowledgeBase,
  getKnowledgeBases,
  getOrgAnalytics,
};