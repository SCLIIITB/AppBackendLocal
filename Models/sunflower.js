const mongoose = require('mongoose');

const sunflowerSchema = new mongoose.Schema({
    // The plot (Models/plot.js) this plant belongs to; empty for records made before plots existed
    plot: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plot',
    },
    sampleid: {
        type: String,
        require: true
    },
    cropname: {
        type: String,
        require: true
    },

    varietyname: {
        type: String,
        require: true
    },

    latitude: {
        type: String,
        require: false
    },
    longitude: {
        type: String,
        require: false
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


    vegetative: {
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
            type: Buffer,
            require: true
        },
    
        image2Url: {
            type: Buffer,
            require: true
        },
    
        image3Url: {
            type: Buffer,
            require: true
        },

    },


    flowerinitiation: {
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
            type: Buffer,
            require: true
        },
    
        image2Url: {
            type: Buffer,
            require: true
        },
    
        image3Url: {
            type: Buffer,
            require: true
        },

    },

    grainfillinig: {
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
            type: Buffer,
            require: true
        },
    
        image2Url: {
            type: Buffer,
            require: true
        },
    
        image3Url: {
            type: Buffer,
            require: true
        },

    },

    harvest: {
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
            type: Buffer,
            require: true
        },
    
        image2Url: {
            type: Buffer,
            require: true
        },
    
        image3Url: {
            type: Buffer,
            require: true
        },

    },

    physiological: {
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
            type: Buffer,
            require: true
        },
    
        image2Url: {
            type: Buffer,
            require: true
        },
    
        image3Url: {
            type: Buffer,
            require: true
        },

    },
    
    capitulumdiameter: {
        type: String,
        require: true
    },

    numberofseeds: {
        type: String,
        require: true
    },

    yield: {
        type: String,
        require: true
    },

    seedweight: {
        type: String,
        require: true
    },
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
});

var Sunflower = mongoose.model('Sunflower', sunflowerSchema);
module.exports = Sunflower;