const express = require('express');
const router = express.Router();
const jadwalController = require('../controllers/jadwalController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, jadwalController.getAll);
router.post('/', authenticateToken, jadwalController.create);
router.put('/:id', authenticateToken, jadwalController.update);
router.delete('/:id', authenticateToken, jadwalController.remove);
router.patch('/:id/selesai', authenticateToken, jadwalController.tandaiSelesai);

module.exports = router;
