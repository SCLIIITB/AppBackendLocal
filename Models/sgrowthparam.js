const mongoose = require('mongoose');

const sgrowthParams = new mongoose.Schema({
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
});

var GrowthParameters = mongoose.model('SGrowthParameters',sgrowthParams);
module.exports = GrowthParameters;