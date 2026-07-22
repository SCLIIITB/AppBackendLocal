const express = require('express');
const router = express.Router();
const { createUser, login, addFarm,addCrop,getFarm,getCrop,getName,verify_token,addMaize,addSunflower,addTomato,addgrowthparams,addpicking,getGrowthParams,getPickings,getTomato,getMaize,getSunflower,verifyEmail,addMaizeGrowth,addSunflowerGrowth,addMaizeYield,addSunflowerYield,forgetPassword,validateOtp,modifyPassword,getSunflowerparameters,getMaizeparameters } = require('../controllers/user')

router.post('/createuser', createUser);
router.post('/login', login);
router.post('/addfarm',addFarm);
router.post('/addcrops',addCrop);
router.post('/getfarm',getFarm);
router.post('/getcrops',getCrop);
router.post('/getname',getName);
router.post('/verify',verify_token);
router.post('/addmaize',addMaize);
router.post('/addsunflower',addSunflower);
router.post('/addtomato',addTomato);
router.post('/addgrowthparam',addgrowthparams);
router.post('/addpicking',addpicking);
router.post('/getgp',getGrowthParams);
router.post('/getpicking',getPickings);
router.post('/gettomato',getTomato);
router.post('/getsunflower',getSunflower);
router.post('/getmaize',getMaize);
router.get('/verifyEmail/:token',verifyEmail)
router.post('/addmaizegrowth',addMaizeGrowth);
router.post('/addmaizeyield',addMaizeYield);
router.post('/addsunflowergrowth',addSunflowerGrowth);
router.post('/addsunfloweryield',addSunflowerYield);
router.post('/forgetPassword',forgetPassword);
router.post('/validateOtp',validateOtp);
router.post('/modifyPassword',modifyPassword);
router.post('/getsunflowerparam',getSunflowerparameters);
router.post('/getmaizeparam',getMaizeparameters);
module.exports = router
