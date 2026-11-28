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
        type: String,
        require: false,
    },
    image2Url: {
        type: String,
        require: false,
    },
    image3Url: {
        type: String,
        require: false,
    },
    coordinates1: [[Number]], 
    coordinates2: [[Number]], 
    coordinates3: [[Number]], 
    // Plants YOLO detected in each photo when it was taken in the app (null = not known)
    plantsDetected1: { type: Number, default: null },
    plantsDetected2: { type: Number, default: null },
    plantsDetected3: { type: Number, default: null },
    // True when the user had plant detection turned off when taking this photo
    detectionSkipped1: { type: Boolean, default: false },
    detectionSkipped2: { type: Boolean, default: false },
    detectionSkipped3: { type: Boolean, default: false },
});

var GrowthParameters = mongoose.model('GrowthParameters', growthParams);
module.exports = GrowthParameters;
