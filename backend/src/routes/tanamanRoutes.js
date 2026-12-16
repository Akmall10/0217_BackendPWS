const express = require('express');
const router = express.Router();
const tanamanController = require('../controllers/tanamanController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, tanamanController.getAll);
router.get('/:id', authenticateToken, tanamanController.getById);
router.post('/', authenticateToken, tanamanController.create);
router.put('/:id', authenticateToken, tanamanController.update);
router.delete('/:id', authenticateToken, tanamanController.remove);

module.exports = router;
