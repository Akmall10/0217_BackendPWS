const express = require('express');
const router = express.Router();
const jurnalController = require('../controllers/jurnalController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, jurnalController.getAll);
router.post('/', authenticateToken, jurnalController.create);
router.put('/:id', authenticateToken, jurnalController.update);
router.delete('/:id', authenticateToken, jurnalController.remove);

module.exports = router;
