// To create a model of map that points the E, T, R, P, V1, V2, V3 to crop uid.
const mongoose = require('mongoose');

var mapSchema = new mongoose.Schema({
    E: {
        type: String,
        require: true
    },
    T: {
        type: String,
        require: true
    },
    R: {
        type: String,
        require: true
    },
    P: {
        type: String,
        require: true
    },
    V1: {
        type: String
    },
    V2: {
        type: String
    },
    V3: {
        type: String
    },
    crop: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Crop',
        require: true
    },
    type: {
        type: String,
        require: true
    },
});

var Map = mongoose.model('Map', mapSchema);
module.exports = Map;