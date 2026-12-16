const express = require('express');
const router = express.Router();
const kategoriController = require('../controllers/kategoriController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.get('/', authenticateToken, kategoriController.getAll);
router.post('/', requireAdmin, kategoriController.create);
router.put('/:id', requireAdmin, kategoriController.update);
router.delete('/:id', requireAdmin, kategoriController.remove);

module.exports = router;
