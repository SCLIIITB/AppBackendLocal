const mongoose = require('mongoose');
const Maize = require('../Models/maize');
const Sunflower = require('../Models/sunflower');
const Tomato = require('../Models/tomato')
const Crop = require('../Models/crop');

const farmSchema = new mongoose.Schema({
    farmname: {
        type: String,
        require: true
    },

    tomatoes: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: Tomato
        }
    ],
    maizes: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: Maize
        }
    ], sunflowers: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: Sunflower
        }
    ]
});

var Farm = mongoose.model('Farm', farmSchema);
module.exports = Farm;