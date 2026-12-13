const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const role = require('../middleware/role');
const { uploadPartnerLogo } = require('../middleware/upload');
const { validateObjectId } = require('../middleware/validation');
const {
  getRewards,
  createReward,
  updateReward,
  deleteReward,
  getPartners,
  createPartner,
  updatePartner,
  deletePartner,
} = require('../controllers/homeContentController');

router.get('/rewards', getRewards);
router.post('/rewards', auth, role.isPresident, createReward);
router.put('/rewards/:id', auth, role.isPresident, validateObjectId, updateReward);
router.delete('/rewards/:id', auth, role.isPresident, validateObjectId, deleteReward);

router.get('/partners', getPartners);
router.post('/partners', auth, role.isPresident, uploadPartnerLogo.single('logo'), createPartner);
router.put('/partners/:id', auth, role.isPresident, validateObjectId, uploadPartnerLogo.single('logo'), updatePartner);
router.delete('/partners/:id', auth, role.isPresident, validateObjectId, deletePartner);

module.exports = router;
