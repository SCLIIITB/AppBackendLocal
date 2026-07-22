const mongoose = require('mongoose');

const growthParams = new mongoose.Schema({
    days: {
        type: String, // This stores the number of days after planting
        require: true,
    },

    selectedgp: {   
        type: String, // This stores the selected growth parameter
        require: true,
    },

    plantheight: {
        type: String,
        require: true,
    },
    girth: {
        type: String,
        require: true,
    },
    numberofbranches: {
        type: String,
        require: true,
    },
    lwp: {
        type: String,
        require: true,
    },
    canopyspread: {
        type: String,
        require: true,
    },
    lai: {
        type: String,
        require: true,
    },
    image1Url: {
        type: Buffer,
        require: true,
    },
    image2Url: {
        type: Buffer,
        require: true,
    },
    image3Url: {
        type: Buffer,
        require: true,
    },
    coordinates1: [[Number]], 
    coordinates2: [[Number]], 
    coordinates3: [[Number]], 
});

var GrowthParameters = mongoose.model('GrowthParameters', growthParams);
module.exports = GrowthParameters;
