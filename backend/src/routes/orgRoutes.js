const express = require('express');
const router = express.Router();
const {
  addUserToOrg,
  getOrgUsers,
  createKnowledgeBase,
  getKnowledgeBases,
  getOrgAnalytics,
} = require('../controllers/orgController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/analytics', getOrgAnalytics);

router.post('/users', authorize('org_admin', 'super_admin'), addUserToOrg);
router.get('/users', authorize('org_admin', 'super_admin'), getOrgUsers);

router.post('/knowledge-bases', authorize('org_admin', 'super_admin', 'knowledge_manager'), createKnowledgeBase);
router.get('/knowledge-bases', getKnowledgeBases);

module.exports = router;