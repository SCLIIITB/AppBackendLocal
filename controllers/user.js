const mongoose = require('mongoose');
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
const Plot = require('../Models/plot');
const jwt = require('jsonwebtoken');

// ---------- Validation / ownership helpers ----------

// Coerce a request value to a plain string. Objects (e.g. {"$ne": null}) are rejected
// so they can never reach a Mongo query as an operator.
const str = (v) => {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return '';
  return String(v);
};

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isValidId = (id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);

// Placeholder OTP that new users and used OTPs are set to; it must never be accepted.
const UNUSED_OTP = '0000';
const isValidOtp = (otp) => typeof otp === 'string' && /^\d{4}$/.test(otp) && otp !== UNUSED_OTP;

const MAIZE_STAGES = ['kneeheight', 'tassellingstage', 'grainfilling', 'harvest', 'physiological'];
// The sunflower schema spells the grain filling stage "grainfillinig"; the app sends "grainfilling".
const SUNFLOWER_STAGES = {
  vegetative: 'vegetative',
  flowerinitiation: 'flowerinitiation',
  grainfilling: 'grainfillinig',
  grainfillinig: 'grainfillinig',
  harvest: 'harvest',
  physiological: 'physiological',
};
const TOMATO_PICKINGS = ['picking1', 'picking2', 'picking3', 'picking4', 'picking5', 'picking6'];

const CROP_FIELD = { tomato: 'tomatoes', maize: 'maizes', sunflower: 'sunflowers' };

const AREA_UNITS = ['sqft', 'acre', 'sqm'];

// Optional positive number sent as text. Returns '' when blank, the number as a
// string when valid, or null when it isn't a positive number.
const optionalPositiveNumber = (v) => {
  const s = str(v).trim();
  if (s === '') return '';
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? String(n) : null;
};

// Area unit, defaulting to sqft. Returns null for an unknown unit.
const areaUnit = (v) => {
  const s = str(v).trim();
  if (s === '') return 'sqft';
  return AREA_UNITS.includes(s) ? s : null;
};

async function userOwnsFarm(userId, farmId) {
  if (!isValidId(String(userId)) || !isValidId(farmId)) return false;
  return !!(await User.exists({ _id: userId, farms: farmId }));
}

async function userOwnsCrop(userId, cropId, type) {
  if (!isValidId(String(userId)) || !isValidId(cropId)) return false;
  const user = await User.findById(userId).select('farms').lean();
  if (!user || !user.farms || user.farms.length === 0) return false;
  return !!(await Farm.exists({ _id: { $in: user.farms }, [CROP_FIELD[type]]: cropId }));
}

// The fixed admin login comes from .env (ADMIN_USERNAME / ADMIN_PASSWORD); there is no sign-up for it.
const adminUsername = () => (process.env.ADMIN_USERNAME || '').trim();
const isAdminName = (name) => !!adminUsername() && String(name).trim().toLowerCase() === adminUsername().toLowerCase();

// Compares two strings in constant time, so the admin password can't be guessed from response timing.
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const forbidden = (res, message = 'You do not have access to this record') =>
  res.status(403).send({ success: false, message });

const badRequest = (res, message) => res.status(400).send({ success: false, message });

// ---------- Auth ----------

exports.createUser = async (req, res) => {
  try {
    const name = req.body.name;
    const email = req.body.email;
    const gender = str(req.body.gender);
    let password = req.body.password;
    const verificationtoken = crypto.randomBytes(16).toString('hex');
    const verified = false;
    const otp = UNUSED_OTP;

    if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
      return badRequest(res, 'Name, email and password are required');
    }
    if (isAdminName(name)) return res.json({ success: false, message: 'Email or Username is already in use' });

    const isnewUser1 = await User.findOne({ email: email });
    const isnewUser2 = await User.findOne({ name: name });

    if (isnewUser1 || isnewUser2 ) return res.json({ success: false, message: 'Email or Username is already in use' });

    const salt = await bcrypt.genSalt(10);
    password = await bcrypt.hash(password, salt);

    const user = new User({ name, email, verificationtoken, verified, gender, password, otp});
    const token = jwt.sign({ _id: user._id, name: name, role: 'user' }, process.env.JWT_SECRET_KEY, { expiresIn: "7d" });
    await user.save();

    try {
      sendEmail(email, verificationtoken);
    } catch (err) {
      console.log('Error sending email:', err);
    }

    return res.send({ success: true, token: token, role: 'user' });
  } catch (error) {
    console.error('Error in createUser:', error);
    return res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

const sendEmail = async (email, token) => {
  var transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: 'devfarmlandanalytics@gmail.com',
      pass: 'srtiezfnpwmjmvsm'
    }
  });

  var mailOptions = {
    from: 'devfarmlandanalytics@gmail.com',
    to: email,
    subject: 'Email Verification',
    text: 'Click on the link to verify your email: http://10.0.2.2:8000/verifyEmail/' + token
  };
  transporter.sendMail(mailOptions, function (error, info) {
    if (error) {
      console.log('Error sending verification email:', error.message);
    }
  });
}

exports.verifyEmail = async (req, res) => {
  try {
    const user = await User.findOne({ verificationtoken: str(req.params.token) });
    if (!user) return res.send("Invalid token");
    user.verified = true;
    await user.save();
    return res.send("Email verified successfully");
  } catch (error) {
    return res.status(500).send("Error in verifying email");
  }
}

exports.login = async (req, res) => {
  try {
    const name = req.body.name;
    const password = req.body.password;
    if (!isNonEmptyString(name) || !isNonEmptyString(password)) {
      return res.send({ success: false, message: 'Username and password are required' });
    }

    // Fixed admin login
    if (isAdminName(name)) {
      const adminPassword = process.env.ADMIN_PASSWORD || '';
      if (!adminPassword || !safeEqual(password, adminPassword)) {
        return res.send({ success: false, message: 'Incorrect username or password' });
      }
      const token = jwt.sign({ _id: 'admin', name: adminUsername(), role: 'admin' }, process.env.JWT_SECRET_KEY, { expiresIn: '1d' });
      return res.send({ success: true, token, role: 'admin' });
    }

    const user = await User.findOne({ name: name });
    if (!user) return res.json({ success: false, message: 'Account does not exist with this Username' })

    const passwordOk = user.password ? await bcrypt.compare(password, user.password) : false;
    if (!passwordOk) {
      return res.send({ success: false, message: 'Incorrect username or password' });
    }

    const token = jwt.sign({ _id: user._id, name: name, role: 'user' }, process.env.JWT_SECRET_KEY, { expiresIn: '7d' })
    return res.send({ success: true, token, role: 'user' })
  } catch (error) {
    console.error('Error in login:', error);
    return res.status(500).send({ success: false, message: 'Error try again' });
  }
}

exports.getName = async (req, res) => {
  try {
    const token = req.body.token;
    if (!isNonEmptyString(token)) return res.send({ name: '' });
    const verify = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const user = await User.findById(verify._id);
    return res.send({ name: user ? user.name : '' });
  } catch (error) {
    return res.send({ name: '' });
  }
}

exports.forgetPassword = async (req, res) => {
  try {
    const name = req.body.name;
    if (!isNonEmptyString(name)) return res.send({ success: false, message: "Username is required" });

    const user = await User.findOne({ name: name });
    if (!user) return res.send({ success: false, message: "No user found with this name" });

    // Random 4 digit OTP (1000-9999, so it can never equal the "0000" placeholder)
    const otp = String(crypto.randomInt(1000, 10000));
    const email = user.email;
    user.otp = otp;
    await user.save();

    var transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'devfarmlandanalytics@gmail.com',
        pass: 'srtiezfnpwmjmvsm'
      }
    });

    var mailOptions = {
      from: 'devfarmlandanalytics@gmail.com',
      to: email,
      subject: 'Forgot Password',
      text: 'Use the following otp to modify password ' + otp
    };
    transporter.sendMail(mailOptions, function (error, info) {
      if (error) {
        res.send({ success: false, message: "Email Sending Failed" });
      }
      else {
        res.send({ success: true, message: "Mail Sent" });
      }
    });
  } catch (error) {
    console.error('Error in forgetPassword:', error);
    return res.status(500).send({ success: false, message: 'Server error' });
  }
}

exports.validateOtp = async (req, res) => {
  try {
    const name = req.body.name;
    const otp = req.body.otp;
    if (!isNonEmptyString(name) || !isValidOtp(otp)) {
      return res.send({ success: false, message: "Invalid otp" });
    }

    const user = await User.findOne({ name: name, otp: otp });
    if (!user) return res.send({ success: false, message: "Invalid otp" });

    return res.send({ success: true, message: "Valid otp" });
  } catch (error) {
    return res.status(500).send({ success: false, message: 'Server error' });
  }
}

exports.modifyPassword = async (req, res) => {
  try {
    const name = req.body.name;
    const otp = req.body.otp;
    const password = req.body.password;
    if (!isNonEmptyString(name) || !isValidOtp(otp) || !isNonEmptyString(password)) {
      return res.send({ success: false, message: "Error Occured Finding User" });
    }

    const user = await User.findOne({ name: name, otp: otp });
    if (!user) return res.send({ success: false, message: "Error Occured Finding User" });

    const salt = await bcrypt.genSalt(10)
    user.password = await bcrypt.hash(password, salt);
    user.otp = UNUSED_OTP;
    await user.save();
    return res.send({ success: true, message: "Password modified successfully" });
  } catch (error) {
    return res.status(500).send({ success: false, message: 'Server error' });
  }
}

// ---------- User settings ----------

exports.getSettings = async (req, res) => {
  try {
    if (!isValidId(String(req.userId))) return forbidden(res);
    const user = await User.findById(req.userId).select('plantDetection').lean();
    if (!user) return forbidden(res);
    return res.send({ success: true, plantDetection: user.plantDetection !== false });
  } catch (e) {
    return res.status(500).send({ success: false, message: 'Server error' });
  }
}

exports.saveSettings = async (req, res) => {
  try {
    if (!isValidId(String(req.userId))) return forbidden(res);
    if (typeof req.body.plantDetection !== 'boolean') return badRequest(res, 'plantDetection must be true or false');
    await User.findByIdAndUpdate(req.userId, { plantDetection: req.body.plantDetection });
    return res.send({ success: true, plantDetection: req.body.plantDetection });
  } catch (e) {
    return res.status(500).send({ success: false, message: 'Server error' });
  }
}

exports.verify_token = async (req, res) => {
  const token = req.body.token;
  if (!isNonEmptyString(token)) {
    return res.send({ result: false });
  }
  jwt.verify(token, process.env.JWT_SECRET_KEY, function (err, decode) {
    if (err) {
      return res.send({ result: false });
    }
    else
      return res.send({ result: true, role: decode.role === 'admin' ? 'admin' : 'user' });
  });
}

// ---------- Farms ----------
// Routes below run behind requireAuth, so req.userId is the logged-in user.

// Offline-created records carry an id generated on the phone. Returns that id when it
// is a valid ObjectId, null when none was sent, and false when one was sent but is invalid.
function clientId(value) {
  if (value === undefined || value === null || value === '') return null;
  return isValidId(value) ? value : false;
}

exports.addFarm = async (req, res) => {
  try {
    const farmname = req.body.farmname;
    if (!isNonEmptyString(farmname)) return badRequest(res, 'Farm name is required');

    // Farms saved offline by older app versions carry a uuid instead of an ObjectId;
    // ignore such ids and create the farm with a new one, as before.
    const farmarea = optionalPositiveNumber(req.body.farmarea);
    if (farmarea === null) return badRequest(res, 'Farm area must be a positive number');
    const farmareaunit = areaUnit(req.body.farmareaunit);
    if (farmareaunit === null) return badRequest(res, 'Farm area unit must be sqft, acre or sqm');

    const farmId = clientId(req.body.farm_id) || null;
    if (farmId && await Farm.exists({ _id: farmId })) {
      // Re-sent by offline sync: succeed only if it is already this user's farm.
      if (!(await userOwnsFarm(req.userId, farmId))) return forbidden(res);
      return res.send({ success: true, message: "Farm already added", farmid: farmId, farm_id: farmId });
    }

    const fields = { farmname, farmarea, farmareaunit };
    const farm = new Farm(farmId ? { _id: farmId, ...fields } : fields);
    await farm.save();
    await User.findByIdAndUpdate(req.userId, { $push: { farms: farm._id } });
    console.log("new farm added", farm._id);
    return res.send({ success: true, message: "New Farm added succesfully!" ,farmid: farm._id, farm_id: farm._id});
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new farm. Please try again" });
  }
}

// ---------- Plots (crops inside a farm) and plants ----------

const PLANT_MODELS = { tomato: Tomato, maize: Maize, sunflower: Sunflower };

// Fields left out when listing plants, so the response doesn't carry the photos.
const PLANT_LIST_EXCLUDE = {
  tomato: "-dapData.image1Url -dapData.image2Url -dapData.image3Url",
  maize: "-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url",
  sunflower: "-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url",
};

// Returns the plot when it exists and belongs to one of the user's farms, otherwise null.
async function findOwnedPlot(userId, plotId) {
  if (!isValidId(plotId)) return null;
  const plot = await Plot.findById(plotId);
  if (!plot) return null;
  return (await userOwnsFarm(userId, String(plot.farm))) ? plot : null;
}

const plotSummary = (plot) => ({
  _id: plot._id,
  farm: plot.farm,
  croptype: plot.croptype,
  plotcode: plot.plotcode,
  cropname: plot.cropname,
  varietyname: plot.varietyname,
  sowndate: plot.sowndate,
  irrigationstatus: plot.irrigationstatus,
  cropcondition: plot.cropcondition,
  latitude: plot.latitude,
  longitude: plot.longitude,
  plotarea: plot.plotarea,
  plotareaunit: plot.plotareaunit,
  plantspacing: plot.plantspacing,
  plantCount: (plot.plants || []).length,
});

exports.addPlot = async (req, res) => {
  try {
    const farmid = req.body.farm_id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);

    const cropname = str(req.body.cropname);
    const croptype = cropname.toLowerCase();
    if (!PLANT_MODELS[croptype]) return badRequest(res, 'Please select a crop (Tomato, Maize or Sunflower)');

    const plotcode = str(req.body.plotcode).trim();
    if (!plotcode) return badRequest(res, 'Please enter a Plot ID');
    if (plotcode.length > 30) return badRequest(res, 'Plot ID must be 30 characters or fewer');

    const plotarea = optionalPositiveNumber(req.body.plotarea);
    if (plotarea === null) return badRequest(res, 'Plot area must be a positive number');
    const plotareaunit = areaUnit(req.body.plotareaunit);
    if (plotareaunit === null) return badRequest(res, 'Plot area unit must be sqft, acre or sqm');
    const plantspacing = optionalPositiveNumber(req.body.plantspacing);
    if (plantspacing === null) return badRequest(res, 'Plant spacing must be a positive number of inches');

    const plotId = clientId(req.body.plot_id);
    if (plotId === false) return badRequest(res, 'Invalid plot id');
    if (plotId) {
      const existing = await Plot.findById(plotId);
      if (existing) {
        // Re-sent by offline sync.
        if (String(existing.farm) !== String(farmid)) return forbidden(res);
        return res.send({ success: true, message: "Crop already added", plot: plotSummary(existing) });
      }
    }

    // Plot IDs must be unique within the farm.
    if (await Plot.exists({ farm: farmid, plotcode })) {
      return res.status(409).send({ success: false, duplicate: true, message: `Plot ID ${plotcode} already exists on this farm` });
    }

    const fields = {
      farm: farmid,
      croptype,
      plotcode,
      cropname,
      varietyname: str(req.body.varietyname),
      sowndate: str(req.body.sowndate),
      irrigationstatus: str(req.body.irrigationstatus),
      cropcondition: str(req.body.cropcondition),
      latitude: str(req.body.latitude),
      longitude: str(req.body.longitude),
      plotarea,
      plotareaunit,
      plantspacing,
      plants: [],
    };
    const plot = new Plot(plotId ? { _id: plotId, ...fields } : fields);
    await plot.save();
    await Farm.findByIdAndUpdate(farmid, { $push: { plots: plot._id } });
    console.log("Plot added", plot._id, croptype);
    return res.send({ success: true, message: "New crop added succesfully!", plot: plotSummary(plot) });
  } catch (error) {
    console.error('Error in addPlot:', error);
    return res.send({ success: false, message: "Cannot add the crop. Please try again" });
  }
}

exports.getPlots = async (req, res) => {
  try {
    const farmid = req.body.farm_id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);
    const plots = await Plot.find({ farm: farmid });
    return res.send({ success: true, plots: plots.map(plotSummary) });
  } catch (error) {
    return res.send({ success: false, plots: [], message: error.message });
  }
}

exports.addPlant = async (req, res) => {
  try {
    const plot = await findOwnedPlot(req.userId, req.body.plot_id);
    if (!plot) return forbidden(res);

    const codes = readSampleCodes(req.body);
    if (!codes) return badRequest(res, 'E, R, T and P are required for the sample ID');

    const plantId = clientId(req.body.plant_id);
    if (plantId === false) return badRequest(res, 'Invalid plant id');

    const Model = PLANT_MODELS[plot.croptype];
    if (plantId) {
      const existing = await Model.findById(plantId).select('plot sampleid');
      if (existing) {
        // Re-sent by offline sync.
        if (String(existing.plot) !== String(plot._id)) return forbidden(res);
        return res.send({ success: true, message: "Plant already added", plant_id: existing._id, sampleid: existing.sampleid });
      }
    }

    // Sample IDs must be unique within the plot.
    if (await Model.exists({ plot: plot._id, sampleid: codes.sampleid })) {
      return res.status(409).send({ success: false, duplicate: true, message: `Sample ID ${codes.sampleid} already exists in this crop` });
    }

    const fields = {
      plot: plot._id,
      sampleid: codes.sampleid,
      E: codes.E, T: codes.T, R: codes.R, P: codes.P,
      // Copied from the plot so exports and existing screens keep working per plant.
      cropname: plot.cropname,
      varietyname: plot.varietyname,
      sowndate: plot.sowndate,
      irrigationstatus: plot.irrigationstatus,
      cropcondition: plot.cropcondition,
      latitude: plot.latitude,
      longitude: plot.longitude,
    };
    if (plot.croptype === 'tomato') {
      Object.assign(fields, { dapData: [], picking1: null, picking2: null, picking3: null, picking4: null, picking5: null, picking6: null });
    } else if (plot.croptype === 'maize') {
      Object.assign(fields, { V1: '1', V2: '2', V3: '3' });
    }

    const plant = new Model(plantId ? { _id: plantId, ...fields } : fields);
    await plant.save();
    await Plot.findByIdAndUpdate(plot._id, { $push: { plants: plant._id } });
    // Also listed on the farm, which is what the growth/yield ownership checks use.
    await Farm.findByIdAndUpdate(plot.farm, { $push: { [CROP_FIELD[plot.croptype]]: plant._id } });
    const map = new Map({ E: codes.E, T: codes.T, R: codes.R, P: codes.P, V1: fields.V1, V2: fields.V2, V3: fields.V3, crop: plant._id, type: plot.croptype });
    await map.save();

    console.log("Plant added", plant._id, codes.sampleid, "to plot", plot._id);
    return res.send({ success: true, message: "Plant added succesfully!", plant_id: plant._id, sampleid: codes.sampleid });
  } catch (error) {
    console.error('Error in addPlant:', error);
    return res.send({ success: false, message: "Cannot add the plant. Please try again" });
  }
}

exports.getPlants = async (req, res) => {
  try {
    const plot = await findOwnedPlot(req.userId, req.body.plot_id);
    if (!plot) return forbidden(res);
    const Model = PLANT_MODELS[plot.croptype];
    const plants = await Model.find({ plot: plot._id }).select(PLANT_LIST_EXCLUDE[plot.croptype]);
    return res.send({ success: true, plot: plotSummary(plot), plants });
  } catch (error) {
    return res.send({ success: false, plants: [], message: error.message });
  }
}

exports.getFarm = async (req, res) => {
  try {
    const token = req.body.token;
    if (!isNonEmptyString(token)) return res.send([]);
    const verify = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const user = await User.findById(verify._id).populate("farms");
    return res.send(user ? user["farms"] : []);
  } catch (error) {
    return res.send([]);
  }
}

exports.getCrop = async (req, res) => {
  const empty = { maize: [], sunflower: [], tomato: [] };
  try {
    const token = req.body.token;
    if (!isNonEmptyString(token)) return res.send(empty);
    const verify = jwt.verify(token, process.env.JWT_SECRET_KEY);
    const farm_id = req.body.farm_id;
    if (!(await userOwnsFarm(verify._id, farm_id))) return res.send(empty);

    const farm = await Farm.findById(farm_id)
      .populate({
        path: "maizes",
        select: "-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url"
      })
      .populate({
        path: "sunflowers",
        select: "-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url"
      })
      .populate({
        path: "tomatoes",
        select: "-dapData.image1Url -dapData.image2Url -dapData.image3Url"
      });
    if (!farm) return res.send(empty);
    return res.send({ maize: farm.maizes || [], sunflower: farm.sunflowers || [], tomato: farm.tomatoes || [] });
  } catch (error) {
    return res.send(empty);
  }
}

// ---------- Adding crops ----------

// Reads the experiment codes shared by every crop type. Returns null if any required code is missing.
function readSampleCodes(body) {
  const E = str(body.E), T = str(body.T), R = str(body.R), P = str(body.P);
  if (!E || !T || !R || !P) return null;
  return { E, T, R, P, sampleid: E + R + T + P };
}

exports.addMaize = async (req, res) => {
  try {
    const farmid = req.body.farm_id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);
    const codes = readSampleCodes(req.body);
    if (!codes) return badRequest(res, 'E, T, R and P are required');

    const V1 = str(req.body.V1), V2 = str(req.body.V2), V3 = str(req.body.V3);
    const crop = new Maize({
      sampleid: codes.sampleid,
      cropname: str(req.body.cropname),
      varietyname: str(req.body.varietyname),
      irrigationstatus: str(req.body.irrigationstatus),
      cropcondition: str(req.body.cropcondition),
      sowndate: str(req.body.sowndate),
      E: codes.E, T: codes.T, R: codes.R, P: codes.P,
      V1, V2, V3,
      latitude: str(req.body.latitude),
      longitude: str(req.body.longitude),
    });
    await crop.save();
    await Farm.findByIdAndUpdate(farmid, { $push: { maizes: crop._id } });

    const map = new Map({ E: codes.E, T: codes.T, R: codes.R, P: codes.P, V1, V2, V3, crop: crop._id, type: "maize" });
    await map.save();
    console.log("Maize added", crop._id);
    return res.send({ success: true, message: "New crop Maize added succesfully!",maize_id: crop._id });
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new Maize crop. Please try again" });
  }
}

exports.addSunflower = async (req, res) => {
  try {
    const farmid = req.body.farm_id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);
    const codes = readSampleCodes(req.body);
    if (!codes) return badRequest(res, 'E, T, R and P are required');

    const V1 = str(req.body.V1), V2 = str(req.body.V2), V3 = str(req.body.V3);
    const crop = new Sunflower({
      sampleid: codes.sampleid,
      cropname: str(req.body.cropname),
      varietyname: str(req.body.varietyname),
      irrigationstatus: str(req.body.irrigated),
      cropcondition: str(req.body.cropcondition),
      sowndate: str(req.body.sowndate),
      latitude: str(req.body.latitude),
      longitude: str(req.body.longitude),
      E: codes.E, T: codes.T, R: codes.R, P: codes.P,
      V1, V2, V3,
    });
    await crop.save();
    await Farm.findByIdAndUpdate(farmid, { $push: { sunflowers: crop._id } });

    const map = new Map({ E: codes.E, T: codes.T, R: codes.R, P: codes.P, V1, V2, V3, crop: crop._id, type: "sunflower" });
    await map.save();
    console.log("Sunflower added", crop._id);
    return res.send({ success: true, message: "New crop Sunflower added succesfully!",sunflower_id: crop._id });
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new Sunflower crop. Please try again" });
  }
}

exports.addTomato = async (req, res) => {
  try {
    const farmid = req.body.farm_id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);
    const codes = readSampleCodes(req.body);
    if (!codes) return badRequest(res, 'E, T, R and P are required');

    const crop = new Tomato({
      sampleid: codes.sampleid,
      cropname: str(req.body.cropname),
      varietyname: str(req.body.varietyname),
      sowndate: str(req.body.sowndate),
      cropcondition: str(req.body.cropcondition),
      latitude: str(req.body.latitude),
      longitude: str(req.body.longitude),
      E: codes.E, T: codes.T, R: codes.R, P: codes.P,
      dapData: [],
      picking1: null, picking2: null, picking3: null, picking4: null, picking5: null, picking6: null,
    });
    await crop.save();
    await Farm.findByIdAndUpdate(farmid, { $push: { tomatoes: crop._id } });

    const map = new Map({ E: codes.E, T: codes.T, R: codes.R, P: codes.P, crop: crop._id, type: "tomato" });
    await map.save();
    console.log("Tomato added", crop._id);
    return res.send({ success: true, message: "New crop added succesfully!", tomato_id: crop._id });
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a new crop. Please try again" });
  }
}

// Legacy generic crop endpoint (not used by the current app).
exports.addCrop = async (req, res) => {
  try {
    const farmid = req.body._id;
    if (!(await userOwnsFarm(req.userId, farmid))) return forbidden(res);

    const b = req.body;
    const crop = new Crop({
      cropname: str(b.cropname),
      varietyname: str(b.varietyname),
      irrigationstatus: str(b.irrigationstatus),
      cropcondition: str(b.cropcondition),
      sowndate: str(b.sowndate),
      image1Url: str(b.image1),
      image2Url: str(b.image2),
      image3Url: str(b.image3),
      plantheight: str(b.plantheight),
      lai: str(b.lai),
      biomass: str(b.biomass),
      cropstage: str(b.cropstage),
      numberofcobs: str(b.numberofcobs),
      coblength: str(b.coblength),
      cobgirth: str(b.cobgirth),
      diameter: str(b.diameter),
      cobweight: str(b.cobweight),
      numberofseedrow: str(b.numberofseedrow),
      numberofgrainsrow: str(b.numberofgrainsrow),
      seedweight: str(b.seedweight),
    });
    await crop.save();
    await Farm.findByIdAndUpdate(farmid, { $push: { tomatoes: crop._id } });

    return res.send({ success: true, message: "New crop added succesfully!" });
  } catch (error) {
    return res.send({ success: false, message: "Cannot add a new crop. Please try again" });
  }
}

// ---------- Growth and yield parameters ----------

exports.addMaizeGrowth = async (req,res) => {
  try {
    const cropid = req.body.cropid;
    const selectedgp = str(req.body.selectedgp);
    if (!MAIZE_STAGES.includes(selectedgp)) return badRequest(res, 'Unknown maize growth stage');
    if (!(await userOwnsCrop(req.userId, cropid, 'maize'))) return forbidden(res);

    const growthParams = new MGrowthParameters({
      plantheight: str(req.body.plantheight),
      lai: str(req.body.lai),
      biomass: str(req.body.biomass),
      image3Url: req.body.image3Url,
    });
    await Maize.findByIdAndUpdate(cropid, { [selectedgp]: growthParams });
    console.log('Added maize growth parameters', cropid, selectedgp);
    return res.send({ success: true, message: "New growthparameter added succesfully!"});
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again" });
  }
}

exports.addSunflowerGrowth = async (req,res) => {
  try {
    const cropid = req.body.cropid;
    const stageField = SUNFLOWER_STAGES[str(req.body.selectedgp)];
    if (!stageField) return badRequest(res, 'Unknown sunflower growth stage');
    if (!(await userOwnsCrop(req.userId, cropid, 'sunflower'))) return forbidden(res);

    const growthParams = new SGrowthParameters({
      plantheight: str(req.body.plantheight),
      lai: str(req.body.lai),
      biomass: str(req.body.biomass),
      image1Url: str(req.body.image1Url),
      image2Url: str(req.body.image2Url),
      image3Url: str(req.body.image3Url),
    });
    await Sunflower.findByIdAndUpdate(cropid, { [stageField]: growthParams });
    return res.send({ success: true, message: "New growthparameter added succesfully!"});
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again" });
  }
}

exports.addMaizeYield = async (req,res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'maize'))) return forbidden(res);

    const b = req.body;
    await Maize.findByIdAndUpdate(cropid, {
      numberofcobs: str(b.numberofcobs),
      coblength: str(b.coblength),
      cobgirth: str(b.cobgirth),
      diameter: str(b.diameter),
      cobweight: str(b.cobweight),
      numberofseedrow: str(b.numberofseedrow),
      numberofgrainsrow: str(b.numberofgrainsrow),
      seedweight: str(b.seedweight),
    });
    console.log('Added maize yield parameters', cropid);
    return res.send({ success: true, message: "New yield parameter added succesfully!"});
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a yieldparameter. Please try again" });
  }
}

exports.addSunflowerYield = async (req,res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'sunflower'))) return forbidden(res);

    const b = req.body;
    await Sunflower.findByIdAndUpdate(cropid, {
      capitulumdiameter: str(b.capitulumdiameter),
      numberofseeds: str(b.numberofseeds),
      yield: str(b.yield),
      seedweight: str(b.seedweight),
    });
    return res.send({ success: true, message: "New yield parameter added succesfully!"});
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a yieldparameter. Please try again" });
  }
}

exports.addpicking = async (req,res) => {
  try {
    const cropid = req.body.cropid;
    const selectedpicking = str(req.body.picking);
    if (!TOMATO_PICKINGS.includes(selectedpicking)) return badRequest(res, 'Unknown picking');
    if (!(await userOwnsCrop(req.userId, cropid, 'tomato'))) return forbidden(res);

    const picking = new Picking({
      fruitweight: str(req.body.fruitweight),
      nooffruitsplant: str(req.body.nooffruitsplant),
      fruitweightplant: str(req.body.fruitweightplant),
    });
    await Tomato.findByIdAndUpdate(cropid, { [selectedpicking]: picking });
    await picking.save();
    return res.send({ success: true, message: "New Picking added succesfully!", picking: picking });
  } catch (e) {
    return res.send({ success: false, message: "Cannot add a Picking. Please try again" });
  }
}

const toCoords = (v) => (Array.isArray(v) ? v : [0, 0]);
// A plant count from the app: a whole number from 0 to 1000, otherwise null (unknown).
const toPlantCount = (v) => {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= 1000 ? n : null;
};

exports.addgrowthparams = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    console.log("In growth parameter, cropid:", cropid);
    if (!(await userOwnsCrop(req.userId, cropid, 'tomato'))) return forbidden(res);

    const b = req.body;
    const selectedgp = b.selectedgp !== undefined && b.selectedgp !== null ? str(b.selectedgp) : "0";
    const growthParams = new GrowthParameters({
      days: str(b.days),
      selectedgp,
      plantheight: str(b.plantheight),
      girth: str(b.girth),
      numberofbranches: str(b.noofbranches),
      lwp: str(b.lwp),
      canopyspread: str(b.canopy),
      lai: str(b.lai),
      image1Url: str(b.image1Url),
      image2Url: str(b.image2Url),
      image3Url: str(b.image3Url),
      coordinates1: toCoords(b.coordinates1),
      coordinates2: toCoords(b.coordinates2),
      coordinates3: toCoords(b.coordinates3),
      plantsDetected1: toPlantCount(b.plantsDetected1),
      plantsDetected2: toPlantCount(b.plantsDetected2),
      plantsDetected3: toPlantCount(b.plantsDetected3),
      detectionSkipped1: b.detectionSkipped1 === true,
      detectionSkipped2: b.detectionSkipped2 === true,
      detectionSkipped3: b.detectionSkipped3 === true,
    });
    const updatedTomato = await Tomato.findByIdAndUpdate(cropid, { $push: { dapData: growthParams } }, { new: true });
    await growthParams.save();
    console.log("Successfully saved growth parameters for Tomato ID:", cropid);
    return res.send({ success: true, message: "New growthparameter added succesfully!", growthparameters: growthParams, tomato: updatedTomato });
  } catch (e) {
    console.error("Error saving growth parameter:", e);
    return res.send({ success: false, message: "Cannot add a growthparameter. Please try again", error: e.message });
  }
}

// ---------- Reading crops ----------

exports.getTomato = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'tomato'))) return forbidden(res);
    const tomato = await Tomato.findById(cropid).select("-dapData.image1Url -dapData.image2Url -dapData.image3Url").lean();
    if (!tomato) return res.send({ tomato: null });

    // The images are left out to keep the response small, so work out on the database
    // side which entries have a saved photo and send yes/no flags instead.
    const hasImage = (field) => ({ $gt: [{ $strLenCP: { $ifNull: [`$$d.${field}`, ''] } }, 0] });
    const [flags] = await Tomato.aggregate([
      { $match: { _id: tomato._id } },
      { $project: { dapData: { $map: { input: { $ifNull: ['$dapData', []] }, as: 'd', in: {
        hasImage1: hasImage('image1Url'),
        hasImage2: hasImage('image2Url'),
        hasImage3: hasImage('image3Url'),
      } } } } },
    ]);
    const flagList = (flags && flags.dapData) || [];
    tomato.dapData = (tomato.dapData || []).map((entry, i) => ({
      ...entry,
      hasImage1: !!(flagList[i] && flagList[i].hasImage1),
      hasImage2: !!(flagList[i] && flagList[i].hasImage2),
      hasImage3: !!(flagList[i] && flagList[i].hasImage3),
    }));
    return res.send({ tomato: tomato });
  } catch (error) {
    return res.send({ tomato: null, error: error.message });
  }
}

exports.getMaize = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'maize'))) return forbidden(res);
    const maize = await Maize.findById(cropid);
    return res.send({ maize: maize });
  } catch (error) {
    return res.send({ maize: null, error: error.message });
  }
}

exports.getSunflower = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'sunflower'))) return forbidden(res);
    const sunflower = await Sunflower.findById(cropid);
    return res.send({ sunflower: sunflower });
  } catch (error) {
    return res.send({ sunflower: null, error: error.message });
  }
}

exports.getSunflowerparameters = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'sunflower'))) return forbidden(res);
    const sunflower = await Sunflower.findById(cropid).select("-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url");
    return res.send({ sunflower: sunflower });
  } catch (error) {
    return res.send({ sunflower: null, error: error.message });
  }
}

exports.getMaizeparameters = async (req, res) => {
  try {
    const cropid = req.body.cropid;
    if (!(await userOwnsCrop(req.userId, cropid, 'maize'))) return forbidden(res);
    const maize = await Maize.findById(cropid).select("-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url");
    return res.send({ maize: maize });
  } catch (error) {
    return res.send({ maize: null, error: error.message });
  }
}
