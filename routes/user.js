const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const { getSettings, saveSettings, addPlot, getPlots, addPlant, getPlants, createUser, login, addFarm,addCrop,getFarm,getCrop,getName,verify_token,addMaize,addSunflower,addTomato,addgrowthparams,addpicking,getTomato,getMaize,getSunflower,verifyEmail,addMaizeGrowth,addSunflowerGrowth,addMaizeYield,addSunflowerYield,forgetPassword,validateOtp,modifyPassword,getSunflowerparameters,getMaizeparameters } = require('../controllers/user')

// Public routes (no login needed)
router.post('/createuser', createUser);
router.post('/login', login);
router.post('/verify',verify_token);
router.get('/verifyEmail/:token',verifyEmail)
router.post('/forgetPassword',forgetPassword);
router.post('/validateOtp',validateOtp);
router.post('/modifyPassword',modifyPassword);

// These verify the token themselves and return an empty result when it is missing/invalid
router.post('/getfarm',getFarm);
router.post('/getcrops',getCrop);
router.post('/getname',getName);

// Protected routes: require a valid token, and the controller checks the farm/crop belongs to the user
router.post('/addfarm', requireAuth, addFarm);
router.post('/addcrops', requireAuth, addCrop);
router.post('/addmaize', requireAuth, addMaize);
router.post('/addsunflower', requireAuth, addSunflower);
router.post('/addtomato', requireAuth, addTomato);
router.post('/addgrowthparam', requireAuth, addgrowthparams);
router.post('/addpicking', requireAuth, addpicking);
router.post('/gettomato', requireAuth, getTomato);
router.post('/getsunflower', requireAuth, getSunflower);
router.post('/getmaize', requireAuth, getMaize);
router.post('/addmaizegrowth', requireAuth, addMaizeGrowth);
router.post('/addmaizeyield', requireAuth, addMaizeYield);
router.post('/addsunflowergrowth', requireAuth, addSunflowerGrowth);
router.post('/addsunfloweryield', requireAuth, addSunflowerYield);
router.post('/getsunflowerparam', requireAuth, getSunflowerparameters);
router.post('/getmaizeparam', requireAuth, getMaizeparameters);

// Plots (crops inside a farm) and the plants (samples) inside each plot
router.post('/addplot', requireAuth, addPlot);
router.post('/getplots', requireAuth, getPlots);
router.post('/addplant', requireAuth, addPlant);
router.post('/getplants', requireAuth, getPlants);

// User settings (e.g. run plant detection when taking photos)
router.post('/getsettings', requireAuth, getSettings);
router.post('/savesettings', requireAuth, saveSettings);
module.exports = router
