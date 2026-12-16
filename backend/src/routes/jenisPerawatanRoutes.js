const express = require('express');
const router = express.Router();
const jenisPerawatanController = require('../controllers/jenisPerawatanController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/', authenticateToken, jenisPerawatanController.getAll);
router.post('/', requireAdmin, jenisPerawatanController.create);
router.put('/:id', requireAdmin, jenisPerawatanController.update);
router.delete('/:id', requireAdmin, jenisPerawatanController.remove);

module.exports = router;
