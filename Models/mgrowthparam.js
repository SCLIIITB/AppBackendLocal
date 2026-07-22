const mongoose = require('mongoose');

const mgrowthParams = new mongoose.Schema({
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

    image3Url: [
        {
            type: Buffer,
            require: true
        }
    ]
});

var MGrowthParameters = mongoose.model('MGrowthParameters',mgrowthParams);
module.exports = MGrowthParameters;