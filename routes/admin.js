const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const admin = require('../controllers/admin');

// Every route here needs the fixed admin login (see ADMIN_USERNAME / ADMIN_PASSWORD in .env).
router.post('/admin/users', requireAdmin, admin.listUsers);
router.post('/admin/farms', requireAdmin, admin.listFarms);
router.post('/admin/farm', requireAdmin, admin.getFarm);
router.post('/admin/plot', requireAdmin, admin.getPlot);
router.post('/admin/plant', requireAdmin, admin.getPlant);
router.post('/admin/entryimages', requireAdmin, admin.getEntryImages);
router.post('/admin/pending', requireAdmin, admin.listPending);
router.post('/admin/yieldsummary', requireAdmin, admin.yieldSummary);
router.post('/admin/farmcsv', requireAdmin, admin.exportFarmCsv);

module.exports = router;
