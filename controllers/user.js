const User = require('../Models/user');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const Maize = require('../Models/maize');
const Sunflower = require('../Models/sunflower');
const Tomato = require('../Models/tomato');
const GrowthParameters = require('../Models/growthparams');
const MGrowthParameters = require('../Models/mgrowthparam');
const SGrowthParameters = require('../Models/sgrowthparam');
const Picking = require('../Models/picking');
const Farm = require('../Models/farm');
const Crop = require('../Models/crop');
const Map = require('../Models/map');
const jwt = require('jsonwebtoken');
const { TopologyDescription } = require('mongodb');
const { get } = require('http');

exports.createUser = async (req, res) => {
  try {
    var name = req.body.name;
    var email = req.body.email;
    var verificationtoken = crypto.randomBytes(16).toString('hex');
    var verified = false;
    var gender = req.body.gender;
    var password = req.body.password;
    var otp = "0000";

    const isnewUser1 = await User.findOne({ email: email });
    const isnewUser2 = await User.findOne({ name: name });

    if (isnewUser1 || isnewUser2 ) return res.json({ success: false, message: 'Email or Username is already in use' });
    
    const salt = await bcrypt.genSalt(10);
    password = await bcrypt.hash(password, salt);
    
    const user = await User({ name, email, verificationtoken, verified, gender, password, otp});
    const token = jwt.sign({ _id: user._id, name: name }, process.env.JWT_SECRET_KEY, { expiresIn: "7d" });
    await user.save();

    try {
      sendEmail(email, verificationtoken);
    } catch (err) {
      console.log('Error sending email:', err);
    }

    return res.send({ success: true, token: token });
  } catch (error) {
    console.error('Error in createUser:', error);
    return res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

const sendEmail = async (email, token) => {
  // console.log("send email")
  var transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'devfarmlandanalytics@gmail.com',
      pass: 'srtiezfnpwmjmvsm'
    }
  });

  // compose email message
  var mailOptions = {
    from: 'devfarmlandanalytics@gmail.com',
    to: email,
    subject: 'Email Verification',
    text: 'Click on the link to verify your email: http://10.0.2.2:8000/verifyEmail/' + token
  };
  // send email
  transporter.sendMail(mailOptions, function (error, info) {
    if (error) {
      // console.log("Error sending email");
      // console.log(error);
    }
    else {
      // console.log('Email sent: ' + info.response);
    }
  });
}

exports.verifyEmail = async (req, res) => {
  // console.log("verify email")
  try {
    const user = await User.findOne({verificationtoken: req.params.token});
    if (!user) return res.send("Invalid token");
    user.verified = true;
    await user.save();
    return res.send("Email verified successfully");
  } catch (error) {
    // console.log("Error in verify email");
    // console.log(error);
    return res.status(500).send("Error in verifying email");
  }
}


exports.login = async (req, res) => {
  // console.log("login")
  // var phonenumber = req.body.phonenumber;
  var name = req.body.name;
  // const isnewUser = await User.IsNumberInUse(phonenumber);

  const isnewUser = await User.findOne({ name: name });
  if (!isnewUser) return res.json({ success: false, message: 'Account does not exist with this Username' })
  
  const isuser = isnewUser;

  if (bcrypt.compare(req.body.password, isuser.password)) {
    const token = jwt.sign({ _id: isuser._id, name: name }, process.env.JWT_SECRET_KEY, { expiresIn: '7d' })
    return res.send({ success: true, token })
  }
  else
    return res.send({ success: false, message: "Error try again" })
}

exports.addFarm = async (req, res) => {
  // console.log("addfarm")
  var token = req.body.token;
  const verify = await jwt.verify(token, process.env.JWT_SECRET_KEY)
  var id = verify._id;

  var farmname = req.body.farmname;
  try {
    var farm = await Farm({ farmname });
    await User.findByIdAndUpdate(id, { $push: { farms: farm._id } });
    await farm.save();
    console.log("new farm added", farm);
    return res.send({ success: true, message: "New Farm added succesfully!" ,farmid: farm._id});
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new farm. Please try again" });
  }
}

exports.getName = async (req, res) => {
  try {
    var token = req.body.token;
    if (!token) return res.send({ name: '' });
    const verify = await jwt.verify(token, process.env.JWT_SECRET_KEY);
    var id = verify._id;
    const user = await User.findById(id);
    return res.send({ name: user ? user.name : '' });
  } catch (error) {
    return res.send({ name: '' });
  }
}

exports.forgetPassword = async (req, res) => {
  const name = req.body.name;

  // Generate a random 4 digit otp
  var otp = Math.floor(1000 + Math.random() * 9000);

  // get user from the name
  const user = await User.findOne({name: name});
  if (!user) return res.send({ success: false, message: "No user found with this name" });

  // get email from the user
  const email = user.email;

  // save the otp to the user
  user.otp = otp;

  // save the user
  await user.save();

  var transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'devfarmlandanalytics@gmail.com',
      pass: 'srtiezfnpwmjmvsm'
    }
  });

  // compose email message
  var mailOptions = {
    from: 'devfarmlandanalytics@gmail.com',
    to: email,
    subject: 'Forgot Password',
    text: 'Use the following otp to modify password ' + otp
  };
  // send email
  transporter.sendMail(mailOptions, function (error, info) {
    if (error) {
      // console.log("Error sending email");
      // console.log(error);
      res.send({ message: "Email Sending Failed" });
    }
    else {
      // console.log('Email sent: ' + info.response);
      res.send({ success: true, message: "Mail Sent" });
    }
  });
}

exports.validateOtp = async (req, res) => {
  const name = req.body.name;
  const otp = req.body.otp;

  // get user from the name & otp
  const user = await User.findOne({
    name: name,
    otp: otp
  });

  // console.log(user);
  if (!user) return res.send({ success: false, message: "Invalid otp" });

  return res.send({ success: true, message: "Valid otp" });
}

exports.modifyPassword = async (req, res) => {
  const name = req.body.name;
  const otp = req.body.otp;
  const password = req.body.password;

  // get user from the name
  const user = await User.findOne({
    name: name,
    otp: otp
  });
  if (!user) return res.send({ success: false, message: "Error Occured Finding User" });

  // save the new password
  const salt = await bcrypt.genSalt(10)
  user.password = await bcrypt.hash(password, salt);
  user.otp = "0000";
  await user.save();
  return res.send({ success: true, message: "Password modified successfully" });
}

exports.addMaizeGrowth = async (req,res) => {
  cropid = req.body.cropid;
  var selectedgp = req.body.selectedgp;
  plantheight = req.body.plantheight;
  lai = req.body.lai;
  biomass = req.body.biomass;
  image3Url = req.body.image3Url;
  console.log('Adding maize growth parameters')
  // console.log(selectedgp)
  // console.log(plantheight)
  // console.log(lai)
  // console.log(biomass)
  try{
    var growthParams = MGrowthParameters({ plantheight, lai, biomass,image3Url });

    await Maize.findByIdAndUpdate(cropid, { [selectedgp]: growthParams } );
    return res.send({ success: true, message: "New growthparameter added succesfully!"});

  }
  catch (e)
  {
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again" });

  }
}

exports.addSunflowerGrowth = async (req,res) => {
  cropid = req.body.cropid;
  var selectedgp = req.body.selectedgp;
  plantheight = req.body.plantheight;
  lai = req.body.lai;
  biomass = req.body.biomass;
  image1Url = req.body.image1Url;
  image2Url = req.body.image2Url;
  image3Url = req.body.image3Url;

  try{
    var growthParams = SGrowthParameters({ plantheight, lai, biomass,image1Url, image2Url, image3Url });
    await Sunflower.findByIdAndUpdate(cropid, { [selectedgp]: growthParams } );
    return res.send({ success: true, message: "New growthparameter added succesfully!"});

  }
  catch (e)
  {
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again" });

  }
}

exports.addMaizeYield = async (req,res) => {
  cropid = req.body.cropid;
  numberofcobs = req.body.numberofcobs;
  coblength = req.body.coblength;
  cobgirth = req.body.cobgirth;
  diameter = req.body.diameter;
  cobweight = req.body.cobweight;
  numberofseedrow = req.body.numberofseedrow;
  numberofgrainsrow = req.body.numberofgrainsrow;
  seedweight = req.body.seedweight;
  console.log('Adding maize yield parameters')
  try{
    await Maize.findByIdAndUpdate(cropid,{numberofcobs,coblength,cobgirth,diameter,cobweight,numberofseedrow,numberofgrainsrow,seedweight});
    console.log(cropid);      
    return res.send({ success: true, message: "New yield parameter added succesfully!"});

  }
  catch (e)
  {
    return res.send({ success: false, message: "Cannot add a yieldparameter. Please try again" });

  }

}

exports.addSunflowerYield = async (req,res) => {
  cropid = req.body.cropid;
  capitulumdiameter = req.body.capitulumdiameter;
  numberofseeds = req.body.numberofseeds;
  yield = req.body.yield;
  seedweight = req.body.seedweight;

  try{
    await Sunflower.findByIdAndUpdate(cropid,{capitulumdiameter,numberofseeds,yield,seedweight});
    return res.send({ success: true, message: "New yield parameter added succesfully!"});

  }
  catch (e)
  {
    return res.send({ success: false, message: "Cannot add a yieldparameter. Please try again" });

  }

}

exports.addMaize = async (req, res) => {
  // console.log("add maize")
  var id = req.body.farm_id;
  var farmid = id;
  cropname = req.body.cropname;
  varietyname = req.body.varietyname;
  irrigationstatus = req.body.irrigationstatus;
  cropcondition = req.body.cropcondition;
  sowndate = req.body.sowndate;
  latitude = req.body.latitude;
  longitude = req.body.longitude;
  E = req.body.E;
  T = req.body.T;
  R = req.body.R;
  P = req.body.P;
  V1 = req.body.V1;
  V2 = req.body.V2;
  V3 = req.body.V3;
  sampleid = E+R+T+P;
  console.log('Adding Maize')
  // console.log("Latitude", latitude)
  // console.log("Longitude", longitude)
  // console.log("add farm requst sent")
  
  try {
    // // console.log(image3Url);
    var crop = await Maize({sampleid,
      cropname, varietyname, irrigationstatus,
      cropcondition,
      sowndate,
      E,
      T,
      R,
      P,
      V1,
      V2,
      V3, latitude,longitude

    });
    await Farm.findByIdAndUpdate(farmid, { $push: { maizes: crop._id } });
    await crop.save();

    // Now we add this to the map
    var map = await Map({ E, T, R, P, V1, V2, V3, crop: crop._id, type: "maize" });
    await map.save();
    console.log("Maize ",crop);
    return res.send({ success: true, message: "New crop Maize added succesfully!",maize_id: crop._id });
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new Maize crop. Please try again" });
  }
}

exports.addSunflower = async (req, res) => {
  // console.log("add Sunflower")
  var id = req.body.farm_id;
  var farmid = id;
  cropname = req.body.cropname;
  varietyname = req.body.varietyname;
  irrigationstatus = req.body.irrigated;
  cropcondition = req.body.cropcondition;
  sowndate = req.body.sowndate;
  E = req.body.E;
  T = req.body.T;
  R = req.body.R;
  P = req.body.P;
  V1 = req.body.V1;
  V2 = req.body.V2;
  V3 = req.body.V3;
  sampleid = E+R+T+P;

  latitude = req.body.latitude;
  longitude = req.body.longitude;

  // console.log("sowndate - ", sowndate)

  // console.log("add farm request sent")
  try {
    // // console.log(image3Url);
    var crop = await Sunflower({
      cropname, varietyname, latitude,longitude,irrigationstatus,
      cropcondition,
      sowndate,
      sampleid,
      E,
      T,
      R,
      P,
      V1,
      V2,
      V3
    });
    await Farm.findByIdAndUpdate(farmid, { $push: { sunflowers: crop._id } });
    await crop.save();
    console.log("Sunflower" , crop);
    // Now we add this to the map
    var map = await Map({ E, T, R, P, V1, V2, V3, crop: crop._id, type: "sunflower" });
    await map.save();


    return res.send({ success: true, message: "New crop Sunflower added succesfully!",sunflower_id: crop._id });
  } catch (error) {
    // console.log(error);
    return res.send({ success: false, message: "Cannot add a new Sunflower crop. Please try again" });
  }
}

exports.addpicking = async (req,res) => {
  // console.log("In add picking")
  var cropid = req.body.cropid;
  var fruitweight = req.body.fruitweight;
  var nooffruitsplant = req.body.nooffruitsplant;
  var fruitweightplant = req.body.fruitweightplant;
  var selectedpicking = req.body.picking;
  try {
    var picking = Picking({ fruitweight, nooffruitsplant,fruitweightplant});
    // console.log("In add picking",selectedpicking,picking._id);
    await Tomato.findByIdAndUpdate(cropid, { [selectedpicking]: picking } );
    await picking.save();
    return res.send({ success: true, message: "New Picking added succesfully!", picking: picking });
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a Picking. Please try again" });
  }
}

exports.addgrowthparams = async (req, res) => {
  console.log("In growth parameter, cropid:", req.body.cropid);
  var cropid = req.body.cropid;
  var selectedgp = String(req.body.selectedgp !== undefined && req.body.selectedgp !== null ? req.body.selectedgp : "0");
  var days = String(req.body.days || "");
  var plantheight = String(req.body.plantheight || "");
  var girth = String(req.body.girth || "");
  var numberofbranches = String(req.body.noofbranches || "");
  var lwp = String(req.body.lwp || "");
  var canopyspread = String(req.body.canopy || "");
  var lai = String(req.body.lai || "");
  var image1Url = req.body.image1Url || "";
  var image2Url = req.body.image2Url || "";
  var image3Url = req.body.image3Url || "";
  var coordinates1 = req.body.coordinates1 || [0, 0];
  var coordinates2 = req.body.coordinates2 || [0, 0];
  var coordinates3 = req.body.coordinates3 || [0, 0];

  try {
    var growthParams = GrowthParameters({ days, selectedgp, plantheight, girth, numberofbranches, lwp, canopyspread, lai, image1Url, image2Url, image3Url, coordinates1, coordinates2, coordinates3 });
    const updatedTomato = await Tomato.findByIdAndUpdate(cropid, { $push: { dapData: growthParams } }, { new: true });
    await growthParams.save();
    console.log("Successfully saved growth parameters for Tomato ID:", cropid);
    return res.send({ success: true, message: "New growthparameter added succesfully!", growthparameters: growthParams, tomato: updatedTomato });
  } catch (e) {
    console.error("Error saving growth parameter:", e);
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again", error: e.message });
  }
}

exports.addTomato = async (req, res) => {
  var token = req.body.token;
  var id = req.body.farm_id;
  var farmid = id;
  var cropname = req.body.cropname;
  var varietyname = req.body.varietyname;
  var cropcondition = req.body.cropcondition;
  var sowndate = req.body.sowndate;
  var latitude = req.body.latitude;
  var longitude = req.body.longitude;
  var E = req.body.E;
  var T = req.body.T;
  var R = req.body.R;
  var P = req.body.P;
  sampleid = E+R+T+P;
  // console.log("addTomato")
  // console.log(sowndate)

  try {
    var crop = Tomato({ sampleid,cropname, varietyname, sowndate, cropcondition, latitude, longitude, E, T, R, P, dapData: [], picking1: null,picking2: null,picking3: null,picking4: null,picking5: null,picking6: null});
    await Farm.findByIdAndUpdate(farmid, { $push: { tomatoes: crop._id } });
    await crop.save();

    // Now we add this to the map
    var map = await Map({ E, T, R, P, crop: crop._id, type: "tomato" });
    await map.save();
    console.log("tomato", crop);
    return res.send({ success: true, message: "New crop added succesfully!", tomato_id: crop._id });
  } catch (e) {
    // console.log(e);
    return res.send({ success: false, message: "Cannot add a new crop. Please try again" });
  }
}

exports.addCrop = async (req, res) => {
  // console.log("add crop")
  var id = req.body._id;
  var farmid = id;
  cropname = req.body.cropname;
  varietyname = req.body.varietyname;
  irrigationstatus = req.body.irrigationstatus;
  cropcondition = req.body.cropcondition;
  sowndate = req.body.sowndate;
  // console.log("backend - ", sowndate)
  image1Url = req.body.image1;
  image2Url = req.body.image2;
  image3Url = req.body.image3;
  plantheight = req.body.plantheight;
  lai = req.body.lai;
  biomass = req.body.biomass;
  cropstage = req.body.cropstage;
  numberofcobs = req.body.numberofcobs;
  coblength = req.body.coblength;
  cobgirth = req.body.cobgirth;
  diameter = req.body.diameter;
  cobweight = req.body.cobweight;
  numberofseedrow = req.body.numberofseedrow;
  numberofgrainsrow = req.body.numberofgrainsrow;
  seedweight = req.body.seedweight;
  // console.log("add farm request sent")
  try {
    // console.log(image3Url);
    var crop = await Crop({
      cropname, varietyname, irrigationstatus,
      cropcondition,
      sowndate,
      image1Url,
      image2Url,
      image3Url,
      plantheight,
      lai,
      biomass,
      cropstage,
      numberofcobs,
      coblength,
      cobgirth,
      diameter,
      cobweight,
      numberofseedrow,
      numberofgrainsrow,
      seedweight
    });
    await Farm.findByIdAndUpdate(farmid, { $push: { tomatoes: crop._id } });
    await crop.save();

    return res.send({ success: true, message: "New crop added succesfully!" });
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new crop. Please try again" });
  }

}

exports.getFarm = async (req, res) => {
  try {
    var token = req.body.token;
    if (!token) return res.send([]);
    const verify = await jwt.verify(token, process.env.JWT_SECRET_KEY);
    var id = verify._id;
    const farm = await User.findById(id).populate("farms");
    var temp = farm ? farm["farms"] : [];
    return res.send(temp);
  } catch (error) {
    return res.send([]);
  }
}

exports.getGrowthParams = async (req,res) => {
  // console.log("In gp")
  var growthparams = req.body.growthparams;
  const getparams = await GrowthParameters.findById(growthparams);

  return res.send(getparams);
}

exports.getPickings = async (req,res) => {
  // console.log("In pickings")
  var pickings = req.body.pickings;
  const getparams = await Picking.findById(pickings);
  return res.send(getparams);
}

exports.getCrop = async (req, res) => {
  try {
    var token = req.body.token;
    if (!token) return res.send({ maize: [], sunflower: [], tomato: [] });
    const verify = await jwt.verify(token, process.env.JWT_SECRET_KEY);
    var id = verify._id;
    const farm_id = req.body.farm_id;
    const maize = await Farm.findById(farm_id).populate({
      path: "maizes",
      select: "-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url"
    });
    const sunflower = await Farm.findById(farm_id).populate({
      path: "sunflowers",
      select: "-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url"
    });
    const tomato = await Farm.findById(farm_id).populate({
      path: "tomatoes",
      select: "-dapData.image1Url -dapData.image2Url -dapData.image3Url"
    });
    return res.send({ maize: maize ? maize["maizes"] : [], sunflower: sunflower ? sunflower["sunflowers"] : [], tomato: tomato ? tomato["tomatoes"] : [] });
  } catch (error) {
    return res.send({ maize: [], sunflower: [], tomato: [] });
  }
}


exports.getTomato = async (req, res) => {
  const tomato = await Tomato.findById(req.body.cropid).select("-dapData.image1Url -dapData.image2Url -dapData.image3Url");
  console.log(tomato)
  return res.send({ tomato: tomato });
}

exports.getMaize = async (req, res) => {
  try {
    var id = req.body.cropid;
    const maize = await Maize.findById(id);
    return res.send({ maize: maize });
  } catch (error) {
    return res.send({ maize: null, error: error.message });
  }
}

exports.getSunflower = async (req, res) => {
  try {
    var id = req.body.cropid;
    const sunflower = await Sunflower.findById(id);
    return res.send({ sunflower: sunflower });
  } catch (error) {
    return res.send({ sunflower: null, error: error.message });
  }
}

exports.getSunflowerparameters = async (req, res) => {
  const sunflower = await Sunflower.findById(req.body.cropid).select("-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url");
  return res.send({ sunflower: sunflower });
}


exports.getMaizeparameters = async (req, res) => {
  const maize = await Maize.findById(req.body.cropid).select("-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url");
  return res.send({ maize: maize });
}

exports.verify_token = async (req, res) => {
  // console.log("verifyToken")
  var token = req.body.token;
  if (!token) {
    return res.send({ result: false });
  }
  jwt.verify(token, process.env.JWT_SECRET_KEY, function (err, decode) {
    if (err) {
      return res.send({ result: false });
    }
    else
      return res.send({ result: true });
  });
}
