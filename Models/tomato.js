const mongoose = require('mongoose');
const GrowthParameters = require('../Models/growthparams');

const dapSchema = new mongoose.Schema({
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
});

const tomatoSchema = new mongoose.Schema({
    sampleid: {
        type: String,
        require: true,
    },
    cropname: {
        type: String,
        require: true,
    },
    varietyname: {
        type: String,
        require: true,
    },
    sowndate: {
        type: String,
        require: true,
    },
    cropcondition: {
        type: String,
        require: true,
    },
    latitude: {
        type: String,
        require: true,
    },
    longitude: {
        type: String,
        require: true,
    },
    E: {
        type: String,
        require: true,
    },
    T: {
        type: String,
        require: true,
    },
    R: {
        type: String,
        require: true,
    },
    P: {
        type: String,
        require: true,
    },
    
    // Use an array of dynamic DAP entries
    dapData: [dapSchema],

    picking1: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
    
    picking2: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
    
    picking3: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
    
    picking4: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
    
    picking5: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
    
    picking6: {
        fruitweight: {
            type: String,
            require: true,
        },
        nooffruitsplant: {
            type: String,
            require: true,
        },
        fruitweightplant: {
            type: String,
            require: true,
        },
    },
});

var Tomato = mongoose.model('Tomato', tomatoSchema);
module.exports = Tomato;
