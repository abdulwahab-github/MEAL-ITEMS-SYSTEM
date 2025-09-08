const express =  require('express');
const { validate } = require('../../middlewares/validate');
const { campaignValidation } = require('../../utils/validationSchema');
const { addCampaign, useCampaign } = require('../../controllers/campaign/campaign');
const router = express.Router();



router.post("/", validate(campaignValidation),  addCampaign);
router.post("/use",  useCampaign);




module.exports = router;
