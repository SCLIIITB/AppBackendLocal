// Admin-only endpoints: browse every user's data, see estimated yield per plot and
// per farm, list photos still waiting for the yield models, and export a farm as CSV.
//
// Yield rules (tomato; maize and sunflower have no models yet):
// - A growth entry's model results come from the photo with the highest fruit count
//   (computed and saved by the inference server, see inference.py /admin/analyze).
// - A plant's estimated yield is the estimated weight from its most recent analysed
//   growth entry (highest DAP), since the model predicts weight per plant at that time.
// - A plot's yield is the sum over its plants; a farm's yield is the sum over its plots,
//   grouped by crop and variety.
// - Recorded yield (entered by users) is shown alongside: tomato = sum of "fruit weight
//   per plant" over pickings (kg); sunflower = its yield field (g).

const mongoose = require('mongoose');
const User = require('../Models/user');
const Farm = require('../Models/farm');
const Plot = require('../Models/plot');
const Tomato = require('../Models/tomato');
const Maize = require('../Models/maize');
const Sunflower = require('../Models/sunflower');

const PLANT_MODELS = { tomato: Tomato, maize: Maize, sunflower: Sunflower };
const IMAGE_EXCLUDE = {
  tomato: '-dapData.image1Url -dapData.image2Url -dapData.image3Url',
  maize: '-kneeheight.image3Url -tassellingstage.image3Url -grainfilling.image3Url -harvest.image3Url -physiological.image3Url',
  sunflower: '-vegetative.image1Url -vegetative.image2Url -vegetative.image3Url -flowerinitiation.image1Url -flowerinitiation.image2Url -flowerinitiation.image3Url -grainfillinig.image1Url -grainfillinig.image2Url -grainfillinig.image3Url -harvest.image1Url -harvest.image2Url -harvest.image3Url -physiological.image1Url -physiological.image2Url -physiological.image3Url',
};
const MAIZE_STAGES = [['kneeheight', 'Knee Height'], ['tassellingstage', 'Tasselling Stage'], ['grainfilling', 'Grain Filling'], ['harvest', 'Harvest'], ['physiological', 'Physiological']];
const SUNFLOWER_STAGES = [['vegetative', 'Vegetative'], ['flowerinitiation', 'Flower Initiation'], ['grainfillinig', 'Grain Filling'], ['harvest', 'Harvest'], ['physiological', 'Physiological']];
const PICKINGS = ['picking1', 'picking2', 'picking3', 'picking4', 'picking5', 'picking6'];

const isValidId = (id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
const num = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const sumOrNull = (values) => {
  const nums = values.filter((v) => v !== null && v !== undefined);
  return nums.length ? nums.reduce((a, b) => a + b, 0) : null;
};
const round = (v, d = 2) => (v === null || v === undefined ? null : Math.round(v * 10 ** d) / 10 ** d);
const fail = (res, status, message) => res.status(status).send({ success: false, message });

// Aggregation test: the unwound $dapData entry has at least one photo.
const HAS_ANY_IMAGE = {
  $or: ['image1Url', 'image2Url', 'image3Url'].map((f) => ({ $gt: [{ $strLenCP: { $ifNull: [`$dapData.${f}`, ''] } }, 0] })),
};

// ---------- Yield calculations ----------

const dapOrder = (entry, index) => {
  const n = parseFloat(entry.selectedgp);
  return Number.isFinite(n) ? n : index;
};

const isAnalysed = (entry) =>
  !!(entry && entry.modelResults && entry.modelResults.runAt && !entry.modelResults.error && num(entry.modelResults.estimatedWeight) !== null);

// YOLO plant counts for one tomato growth entry, from the app's photo check when the
// user took each photo (the admin never runs YOLO): { perImage } or null.
function entryDetection(e) {
  const perImage = [1, 2, 3]
    .filter((n) => e[`plantsDetected${n}`] !== null && e[`plantsDetected${n}`] !== undefined)
    .map((n) => ({ image: n, plantsDetected: e[`plantsDetected${n}`] }));
  return perImage.length ? { perImage } : null;
}

// Yield figures for one plant record.
function plantYield(croptype, plant) {
  if (croptype === 'tomato') {
    const entries = plant.dapData || [];
    let latest = null;
    entries.forEach((e, i) => {
      if (!isAnalysed(e)) return;
      if (!latest || dapOrder(e, i) >= latest.order) latest = { entry: e, order: dapOrder(e, i) };
    });
    const recorded = sumOrNull(PICKINGS.map((p) => num(plant[p] && plant[p].fruitweightplant)));

    // YOLO plant counts per photo (from the user's photo check) for the most recent
    // entry that has any.
    let detection = null;
    entries.forEach((e, i) => {
      const d = entryDetection(e);
      if (d && (!detection || dapOrder(e, i) >= detection.order)) detection = { order: dapOrder(e, i), dap: e.selectedgp, ...d };
    });
    if (detection) delete detection.order;

    return {
      modelsAvailable: true,
      detection,
      entries: entries.length,
      analysedEntries: entries.filter(isAnalysed).length,
      estimatedG: latest ? num(latest.entry.modelResults.estimatedWeight) : null,
      estimatedFromDap: latest ? latest.entry.selectedgp : null,
      recorded,
      recordedUnit: 'kg',
    };
  }
  if (croptype === 'sunflower') {
    return { modelsAvailable: false, estimatedG: null, recorded: num(plant.yield), recordedUnit: 'g' };
  }
  return { modelsAvailable: false, estimatedG: null, recorded: null, recordedUnit: null };
}

function totals(croptype, plantYields) {
  const t = {
    modelsAvailable: croptype === 'tomato',
    plantCount: plantYields.length,
    analysedPlants: plantYields.filter((y) => y.estimatedG !== null).length,
    estimatedTotalG: round(sumOrNull(plantYields.map((y) => y.estimatedG))),
    recordedTotal: round(sumOrNull(plantYields.map((y) => y.recorded)), 3),
    recordedUnit: croptype === 'tomato' ? 'kg' : croptype === 'sunflower' ? 'g' : null,
  };
  return t;
}

const plotInfo = (plot) => ({
  _id: plot._id,
  farm: plot.farm,
  plotcode: plot.plotcode,
  croptype: plot.croptype,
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
});

// Loads a plot's plants (without photos) and works out per-plant and plot totals.
async function loadPlot(plot) {
  const Model = PLANT_MODELS[plot.croptype];
  const plants = Model ? await Model.find({ plot: plot._id }).select(IMAGE_EXCLUDE[plot.croptype]).lean() : [];
  const rows = plants.map((p) => ({ plant: p, yield: plantYield(plot.croptype, p) }));
  return { plot, plants: rows, totals: totals(plot.croptype, rows.map((r) => r.yield)) };
}

// Farm totals grouped by crop + variety.
function farmGroups(loadedPlots) {
  const groups = new Map();
  for (const lp of loadedPlots) {
    const key = `${lp.plot.cropname}|${lp.plot.varietyname || ''}`;
    if (!groups.has(key)) {
      groups.set(key, { cropname: lp.plot.cropname, varietyname: lp.plot.varietyname || '', croptype: lp.plot.croptype, plots: [] });
    }
    groups.get(key).plots.push(lp.totals);
  }
  return [...groups.values()].map((g) => ({
    cropname: g.cropname,
    varietyname: g.varietyname,
    modelsAvailable: g.croptype === 'tomato',
    plotCount: g.plots.length,
    plantCount: g.plots.reduce((a, t) => a + t.plantCount, 0),
    analysedPlants: g.plots.reduce((a, t) => a + t.analysedPlants, 0),
    estimatedTotalG: round(sumOrNull(g.plots.map((t) => t.estimatedTotalG))),
    recordedTotal: round(sumOrNull(g.plots.map((t) => t.recordedTotal)), 3),
    recordedUnit: g.plots[0] ? g.plots[0].recordedUnit : null,
  }));
}

async function ownerOfFarm(farmId) {
  const user = await User.findOne({ farms: farmId }).select('name email').lean();
  return user ? { _id: user._id, name: user.name, email: user.email } : null;
}

async function loadFarm(farmId) {
  const farm = await Farm.findById(farmId).select('farmname farmarea farmareaunit').lean();
  if (!farm) return null;
  const plots = await Plot.find({ farm: farmId }).lean();
  const loaded = [];
  for (const plot of plots) loaded.push(await loadPlot(plot));
  loaded.sort((a, b) => String(a.plot.plotcode || '').localeCompare(String(b.plot.plotcode || ''), undefined, { numeric: true }));
  return { farm, owner: await ownerOfFarm(farmId), plots: loaded, groups: farmGroups(loaded) };
}

// ---------- Endpoints ----------

exports.listUsers = async (req, res) => {
  try {
    const users = await User.find().select('name email verified farms plantDetection').lean();
    const out = [];
    for (const u of users) {
      const plots = await Plot.find({ farm: { $in: u.farms || [] } }).select('plants').lean();
      out.push({
        _id: u._id,
        name: u.name,
        email: u.email,
        verified: !!u.verified,
        plantDetection: u.plantDetection !== false,
        farmCount: (u.farms || []).length,
        plotCount: plots.length,
        plantCount: plots.reduce((a, p) => a + (p.plants || []).length, 0),
      });
    }
    out.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return res.send({ success: true, users: out });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

exports.listFarms = async (req, res) => {
  try {
    const userId = req.body.user_id;
    let farmIds;
    if (userId) {
      if (!isValidId(userId)) return fail(res, 400, 'Invalid user id');
      const user = await User.findById(userId).select('farms').lean();
      if (!user) return fail(res, 404, 'User not found');
      farmIds = user.farms || [];
    }
    const farms = await Farm.find(farmIds ? { _id: { $in: farmIds } } : {}).select('farmname farmarea farmareaunit plots').lean();
    const owners = await User.find({ farms: { $in: farms.map((f) => f._id) } }).select('name farms').lean();
    const ownerOf = (id) => {
      const o = owners.find((u) => (u.farms || []).some((f) => String(f) === String(id)));
      return o ? o.name : null;
    };
    return res.send({
      success: true,
      farms: farms.map((f) => ({
        _id: f._id,
        farmname: f.farmname,
        farmarea: f.farmarea,
        farmareaunit: f.farmareaunit,
        plotCount: (f.plots || []).length,
        owner: ownerOf(f._id),
      })),
    });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

exports.getFarm = async (req, res) => {
  try {
    if (!isValidId(req.body.farm_id)) return fail(res, 400, 'Invalid farm id');
    const data = await loadFarm(req.body.farm_id);
    if (!data) return fail(res, 404, 'Farm not found');
    return res.send({
      success: true,
      farm: data.farm,
      owner: data.owner,
      groups: data.groups,
      plots: data.plots.map((lp) => ({ ...plotInfo(lp.plot), totals: lp.totals })),
    });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

exports.getPlot = async (req, res) => {
  try {
    if (!isValidId(req.body.plot_id)) return fail(res, 400, 'Invalid plot id');
    const plot = await Plot.findById(req.body.plot_id).lean();
    if (!plot) return fail(res, 404, 'Plot not found');
    const lp = await loadPlot(plot);
    const farm = await Farm.findById(plot.farm).select('farmname').lean();

    // Per plant: growth entries with photos, and those not analysed yet (or failed).
    const photoEntries = new globalThis.Map();
    if (plot.croptype === 'tomato') {
      const rows = await Tomato.aggregate([
        { $match: { plot: plot._id } },
        { $unwind: '$dapData' },
        { $match: { $expr: HAS_ANY_IMAGE } },
        {
          $project: {
            entry_id: '$dapData._id',
            dap: '$dapData.selectedgp',
            runAt: '$dapData.modelResults.runAt',
            error: '$dapData.modelResults.error',
            // photos taken with detection off: [skipped, still has no count]
            skipped: [1, 2, 3].map((n) => ({
              $and: [
                { $gt: [{ $strLenCP: { $ifNull: [`$dapData.image${n}Url`, ''] } }, 0] },
                { $eq: [`$dapData.detectionSkipped${n}`, true] },
              ],
            })),
            undetected: [1, 2, 3].map((n) => ({
              $and: [
                { $gt: [{ $strLenCP: { $ifNull: [`$dapData.image${n}Url`, ''] } }, 0] },
                { $eq: [`$dapData.detectionSkipped${n}`, true] },
                { $eq: [{ $ifNull: [`$dapData.plantsDetected${n}`, null] }, null] },
              ],
            })),
          },
        },
      ]);
      for (const r of rows) {
        const key = String(r._id);
        if (!photoEntries.has(key)) photoEntries.set(key, { withPhotos: 0, toRun: [], skippedPhotos: 0, needDetection: 0 });
        const p = photoEntries.get(key);
        p.withPhotos++;
        p.skippedPhotos += r.skipped.filter(Boolean).length;
        p.needDetection += r.undetected.filter(Boolean).length;
        if (!r.runAt || r.error) p.toRun.push({ entry_id: r.entry_id, dap: r.dap, failed: !!r.runAt });
      }
    }

    return res.send({
      success: true,
      plot: plotInfo(plot),
      farmname: farm ? farm.farmname : '',
      owner: await ownerOfFarm(plot.farm),
      totals: lp.totals,
      plants: lp.plants
        .map((r) => {
          const p = photoEntries.get(String(r.plant._id)) || { withPhotos: 0, toRun: [], skippedPhotos: 0, needDetection: 0 };
          return {
            _id: r.plant._id, sampleid: r.plant.sampleid, yield: r.yield,
            entriesWithPhotos: p.withPhotos, entriesToRun: p.toRun,
            // photos the user took with plant detection off, and how many still need it
            detectionSkippedPhotos: p.skippedPhotos, photosNeedingDetection: p.needDetection,
          };
        })
        .sort((a, b) => String(a.sampleid).localeCompare(String(b.sampleid), undefined, { numeric: true })),
    });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

// One plant with all its measurements (photos left out; fetch them with /admin/entryimages).
exports.getPlant = async (req, res) => {
  try {
    const croptype = String(req.body.croptype || '');
    const Model = PLANT_MODELS[croptype];
    if (!Model) return fail(res, 400, 'Unknown crop type');
    if (!isValidId(req.body.plant_id)) return fail(res, 400, 'Invalid plant id');
    const plant = await Model.findById(req.body.plant_id).select(IMAGE_EXCLUDE[croptype]).lean();
    if (!plant) return fail(res, 404, 'Plant not found');

    if (croptype === 'tomato') {
      const hasImage = (field) => ({ $gt: [{ $strLenCP: { $ifNull: [`$$d.${field}`, ''] } }, 0] });
      const [flags] = await Tomato.aggregate([
        { $match: { _id: plant._id } },
        { $project: { dapData: { $map: { input: { $ifNull: ['$dapData', []] }, as: 'd', in: { a: hasImage('image1Url'), b: hasImage('image2Url'), c: hasImage('image3Url') } } } } },
      ]);
      const list = (flags && flags.dapData) || [];
      plant.dapData = (plant.dapData || []).map((e, i) => ({
        ...e,
        hasImage1: !!(list[i] && list[i].a),
        hasImage2: !!(list[i] && list[i].b),
        hasImage3: !!(list[i] && list[i].c),
      }));
    }

    const plot = plant.plot ? await Plot.findById(plant.plot).lean() : null;
    return res.send({ success: true, croptype, plant, plot: plot ? plotInfo(plot) : null, yield: plantYield(croptype, plant) });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

// The three photos of one tomato growth entry.
exports.getEntryImages = async (req, res) => {
  try {
    const { plant_id, entry_id } = req.body;
    if (!isValidId(plant_id) || !isValidId(entry_id)) return fail(res, 400, 'Invalid id');
    const doc = await Tomato.findOne(
      { _id: plant_id, 'dapData._id': entry_id },
      { 'dapData.$': 1 }
    ).lean();
    const entry = doc && doc.dapData && doc.dapData[0];
    if (!entry) return fail(res, 404, 'Entry not found');
    return res.send({ success: true, images: [entry.image1Url || '', entry.image2Url || '', entry.image3Url || ''] });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

// Tomato growth entries that have at least one photo and haven't been analysed yet
// (or failed last time, when include_failed is true).
exports.listPending = async (req, res) => {
  try {
    const includeFailed = !!req.body.include_failed;
    const rows = await Tomato.aggregate([
      { $match: { plot: { $exists: true } } },
      { $unwind: '$dapData' },
      { $match: { $expr: HAS_ANY_IMAGE } },
      {
        $project: {
          plant_id: '$_id',
          entry_id: '$dapData._id',
          sampleid: 1,
          plot: 1,
          selectedgp: '$dapData.selectedgp',
          days: '$dapData.days',
          runAt: '$dapData.modelResults.runAt',
          error: '$dapData.modelResults.error',
        },
      },
    ]);

    const pending = rows.filter((r) => !r.runAt || (includeFailed && r.error));
    const failed = rows.filter((r) => r.runAt && r.error).length;
    const done = rows.filter((r) => r.runAt && !r.error).length;

    // Label each with its plot, farm and owner.
    const plots = await Plot.find({ _id: { $in: [...new Set(pending.map((r) => String(r.plot)))] } }).select('plotcode farm').lean();
    const farms = await Farm.find({ _id: { $in: plots.map((p) => p.farm) } }).select('farmname').lean();
    const owners = await User.find({ farms: { $in: farms.map((f) => f._id) } }).select('name farms').lean();
    const byId = (list) => new globalThis.Map(list.map((x) => [String(x._id), x]));
    const plotMap = byId(plots), farmMap = byId(farms);

    return res.send({
      success: true,
      doneCount: done,
      failedCount: failed,
      pending: pending.map((r) => {
        const plot = plotMap.get(String(r.plot));
        const farm = plot && farmMap.get(String(plot.farm));
        const owner = farm && owners.find((u) => (u.farms || []).some((f) => String(f) === String(farm._id)));
        return {
          plant_id: r.plant_id,
          entry_id: r.entry_id,
          sampleid: r.sampleid,
          dap: r.selectedgp,
          plotcode: plot ? plot.plotcode : '',
          farmname: farm ? farm.farmname : '',
          owner: owner ? owner.name : '',
          failed: !!r.error,
        };
      }),
    });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

// Every farm with its yield totals, for the Yield Estimation tab.
exports.yieldSummary = async (req, res) => {
  try {
    const farms = await Farm.find().select('_id').lean();
    const out = [];
    for (const f of farms) {
      const data = await loadFarm(f._id);
      if (!data || data.plots.length === 0) continue;
      out.push({ _id: data.farm._id, farmname: data.farm.farmname, owner: data.owner ? data.owner.name : null, groups: data.groups });
    }
    out.sort((a, b) => String(a.farmname).localeCompare(String(b.farmname)));
    return res.send({ success: true, farms: out });
  } catch (e) {
    return fail(res, 500, e.message);
  }
};

// ---------- CSV export ----------

// Quotes a CSV cell, and stops spreadsheet apps from treating user text as a formula.
const csvCell = (v) => {
  if (v === undefined || v === null) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+@\t\r]/.test(s) || (/^-/.test(s) && !Number.isFinite(Number(s)))) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const CSV_COLUMNS = [
  'row_type', 'owner', 'farm', 'farm_area', 'farm_area_unit',
  'plot_id', 'crop', 'variety', 'sown_date', 'irrigation', 'crop_condition', 'plot_area', 'plot_area_unit', 'plant_spacing_in', 'latitude', 'longitude',
  'sample_id', 'E', 'R', 'T', 'P',
  'stage_or_dap', 'days', 'plant_height', 'girth', 'number_of_branches', 'lwp', 'canopy_spread', 'lai', 'biomass',
  'capture_plants_detected_top', 'capture_plants_detected_side1', 'capture_plants_detected_side2',
  'detection_off_at_capture_top', 'detection_off_at_capture_side1', 'detection_off_at_capture_side2',
  'model_growth_stage', 'model_raw_count', 'model_semi_ripe_count', 'model_ripe_count', 'model_total_count', 'model_est_weight_per_plant_g', 'model_best_photo', 'model_run_at', 'model_error',
  'picking1_fruit_weight_per_plant_kg', 'picking2_fruit_weight_per_plant_kg', 'picking3_fruit_weight_per_plant_kg', 'picking4_fruit_weight_per_plant_kg', 'picking5_fruit_weight_per_plant_kg', 'picking6_fruit_weight_per_plant_kg',
  'maize_number_of_cobs', 'maize_cob_length', 'maize_cob_girth', 'maize_diameter', 'maize_cob_weight', 'maize_seed_rows', 'maize_grains_per_row', 'maize_seed_weight',
  'sunflower_capitulum_diameter', 'sunflower_number_of_seeds', 'sunflower_yield_g', 'sunflower_seed_weight',
  'plant_estimated_yield_g', 'plant_recorded_yield', 'recorded_yield_unit',
  'plants', 'plants_with_estimate', 'estimated_total_g', 'recorded_total',
];
const PHOTO_NAMES = { 1: 'top', 2: 'side 1', 3: 'side 2' };

exports.exportFarmCsv = async (req, res) => {
  try {
    if (!isValidId(req.body.farm_id)) return fail(res, 400, 'Invalid farm id');
    const data = await loadFarm(req.body.farm_id);
    if (!data) return fail(res, 404, 'Farm not found');
    const { farm, owner } = data;
    const lines = [CSV_COLUMNS.join(',')];
    const push = (row) => lines.push(CSV_COLUMNS.map((c) => csvCell(row[c])).join(','));

    const farmCols = { owner: owner ? owner.name : '', farm: farm.farmname, farm_area: farm.farmarea, farm_area_unit: farm.farmareaunit };

    for (const lp of data.plots) {
      const p = lp.plot;
      const plotCols = {
        ...farmCols,
        plot_id: p.plotcode, crop: p.cropname, variety: p.varietyname, sown_date: p.sowndate, irrigation: p.irrigationstatus,
        crop_condition: p.cropcondition, plot_area: p.plotarea, plot_area_unit: p.plotareaunit, plant_spacing_in: p.plantspacing,
        latitude: p.latitude, longitude: p.longitude,
      };

      for (const { plant, yield: y } of lp.plants) {
        const plantCols = {
          ...plotCols,
          sample_id: plant.sampleid, E: plant.E, R: plant.R, T: plant.T, P: plant.P,
          plant_estimated_yield_g: round(y.estimatedG), plant_recorded_yield: y.recorded, recorded_yield_unit: y.recordedUnit,
        };
        PICKINGS.forEach((pk, i) => { plantCols[`picking${i + 1}_fruit_weight_per_plant_kg`] = plant[pk] && plant[pk].fruitweightplant; });
        if (p.croptype === 'maize') {
          Object.assign(plantCols, {
            maize_number_of_cobs: plant.numberofcobs, maize_cob_length: plant.coblength, maize_cob_girth: plant.cobgirth, maize_diameter: plant.diameter,
            maize_cob_weight: plant.cobweight, maize_seed_rows: plant.numberofseedrow, maize_grains_per_row: plant.numberofgrainsrow, maize_seed_weight: plant.seedweight,
          });
        }
        if (p.croptype === 'sunflower') {
          Object.assign(plantCols, {
            sunflower_capitulum_diameter: plant.capitulumdiameter, sunflower_number_of_seeds: plant.numberofseeds,
            sunflower_yield_g: plant.yield, sunflower_seed_weight: plant.seedweight,
          });
        }

        // One row per growth record.
        const records = [];
        if (p.croptype === 'tomato') {
          for (const e of plant.dapData || []) {
            const m = e.modelResults || {};
            records.push({
              stage_or_dap: e.selectedgp, days: e.days, plant_height: e.plantheight, girth: e.girth, number_of_branches: e.numberofbranches,
              lwp: e.lwp, canopy_spread: e.canopyspread, lai: e.lai,
              capture_plants_detected_top: e.plantsDetected1, capture_plants_detected_side1: e.plantsDetected2, capture_plants_detected_side2: e.plantsDetected3,
              detection_off_at_capture_top: e.detectionSkipped1 ? 'yes' : '', detection_off_at_capture_side1: e.detectionSkipped2 ? 'yes' : '', detection_off_at_capture_side2: e.detectionSkipped3 ? 'yes' : '',
              model_growth_stage: m.growthStage, model_raw_count: m.rawCount, model_semi_ripe_count: m.semiRipeCount, model_ripe_count: m.ripeCount,
              model_total_count: m.totalCount, model_est_weight_per_plant_g: round(num(m.estimatedWeight)), model_best_photo: PHOTO_NAMES[m.bestImage],
              model_run_at: m.runAt, model_error: m.error,
            });
          }
        } else {
          const stages = p.croptype === 'maize' ? MAIZE_STAGES : SUNFLOWER_STAGES;
          for (const [field, label] of stages) {
            const s = plant[field];
            if (!s || (!s.plantheight && !s.lai && !s.biomass)) continue;
            records.push({ stage_or_dap: label, plant_height: s.plantheight, lai: s.lai, biomass: s.biomass });
          }
        }
        if (records.length === 0) push({ row_type: 'plant', ...plantCols });
        for (const r of records) push({ row_type: 'entry', ...plantCols, ...r });
      }

      const t = lp.totals;
      push({
        row_type: 'plot_total', ...plotCols,
        recorded_yield_unit: t.recordedUnit, plants: t.plantCount, plants_with_estimate: t.modelsAvailable ? t.analysedPlants : 'no models yet',
        estimated_total_g: t.estimatedTotalG, recorded_total: t.recordedTotal,
      });
    }

    for (const g of data.groups) {
      push({
        row_type: 'farm_total', ...farmCols, crop: g.cropname, variety: g.varietyname,
        recorded_yield_unit: g.recordedUnit, plants: g.plantCount, plants_with_estimate: g.modelsAvailable ? g.analysedPlants : 'no models yet',
        estimated_total_g: g.estimatedTotalG, recorded_total: g.recordedTotal,
      });
    }

    const safeName = String(farm.farmname || 'farm').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'farm';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}_yield.csv"`);
    return res.send('﻿' + lines.join('\r\n') + '\r\n');
  } catch (e) {
    return fail(res, 500, e.message);
  }
};
