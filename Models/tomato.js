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
    // Plants YOLO detected in each photo when it was taken in the app (null = not known)
    plantsDetected1: { type: Number, default: null },
    plantsDetected2: { type: Number, default: null },
    plantsDetected3: { type: Number, default: null },
    // True when the user had plant detection turned off when taking this photo
    detectionSkipped1: { type: Boolean, default: false },
    detectionSkipped2: { type: Boolean, default: false },
    detectionSkipped3: { type: Boolean, default: false },
    // Written by the inference server when an admin runs the yield models on this
    // entry's photos. Counts come from the photo with the highest total count.
    modelResults: {
        growthStage: String,
        rawCount: Number,
        semiRipeCount: Number,
        ripeCount: Number,
        totalCount: Number,
        estimatedWeight: Number,   // grams per plant, from the regression model
        bestImage: Number,         // 1 = top view, 2 = side view 1, 3 = side view 2
        perImage: [{ image: Number, plantsDetected: Number, totalCount: Number, error: String, _id: false }],
        error: String,
        runAt: Date,
    },
});

const tomatoSchema = new mongoose.Schema({
    // The plot (Models/plot.js) this plant belongs to; empty for records made before plots existed
    plot: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plot',
    },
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
