const mongoose = require('mongoose');

const cropSchema = new mongoose.Schema({
    cropname: {
        type: String,
        require: true
    },

    varietyname: {
        type: String,
        require: true
    },

    irrigationstatus: {
        type: String,
        require: true
    },

    cropcondition: {
        type: String,
        require: true
    },

    sowndate: {
        type: String,
        require: true
    },

    image1Url: {
        type: String,
        require: true
    },

    image2Url: {
        type: String,
        require: true
    },

    image3Url: {
        type: String,
        require: true
    },

    additionalremarks: {
        type: String,
        require: false
    },

    plantheight: {
        type: String,
        require: true
    },

    lai: {
        type: String,
        require: true
    },

    biomass: {
        type: String,
        require: true
    },

    cropstage: {
        type: String,
        require: true
    },

    numberofcobs: {
        type: String,
        require: true
    },

    coblength: {
        type: String,
        require: true
    },

    cobgirth: {
        type: String,
        require: true
    },

    diameter: {
        type: String,
        require: true
    },

    cobweight: {
        type: String,
        require: true
    },

    numberofseedrow: {
        type: String,
        require: true
    },

    numberofgrainsrow: {
        type: String,
        require: true
    },

    seedweight: {
        type: String,
        require: true
    },
});

var Crop = mongoose.model('Crop', cropSchema);
module.exports = Crop;