// A plot inside a farm: one crop (tomato, maize or sunflower) with its sowing and
// field details. Individual plants (samples) are stored as Tomato/Maize/Sunflower
// records that point back to the plot through their `plot` field.
const mongoose = require('mongoose');

const plotSchema = new mongoose.Schema({
    farm: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Farm',
        required: true,
    },
    croptype: {
        type: String,
        enum: ['tomato', 'maize', 'sunflower'],
        required: true,
    },
    // Plot ID entered by the user (e.g. "A3"), unique within the farm
    plotcode: { type: String },
    cropname: { type: String, required: true },
    varietyname: { type: String },
    sowndate: { type: String },
    irrigationstatus: { type: String },
    cropcondition: { type: String },
    latitude: { type: String },
    longitude: { type: String },
    // Plot area and its unit: 'sqft' (default), 'acre' or 'sqm'
    plotarea: { type: String },
    plotareaunit: { type: String, default: 'sqft' },
    // Spacing between plants, in inches
    plantspacing: { type: String },
    // Ids of the plant records (in the collection matching croptype)
    plants: [{ type: mongoose.Schema.Types.ObjectId }],
});

var Plot = mongoose.model('Plot', plotSchema);
module.exports = Plot;
